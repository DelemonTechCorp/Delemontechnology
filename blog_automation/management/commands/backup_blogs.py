"""
Daily backup of the blogs and their images. Runs on PostgreSQL (the live server) only;
on a local SQLite database it stops without saving anything.
Blogs are handled one at a time, so it needs little memory however many there are.
If it is ever stopped halfway, just run it again: it carries on where it stopped.

    python manage.py backup_blogs

Writes to the project's backups/ folder:
    blog_backup.jsonl    one single file; new and edited blogs are added at the end
    blog_media/          a copy of every image the blogs use (same sub-folders as media/)

settings.py needs one line, with your own app and model name:
    BLOG_BACKUP_MODEL = "main.BlogPost"
If blogs have child tables, use a list with the blog first:
    BLOG_BACKUP_MODEL = ["main.BlogPost", "main.BlogImage"]
"""
import hashlib
import json
import os
import re
import shutil
from datetime import datetime
from pathlib import Path
from urllib.parse import unquote, urlparse

from django.apps import apps
from django.conf import settings
from django.core import serializers
from django.core.exceptions import SuspiciousOperation
from django.core.files.storage import default_storage
from django.core.management.base import BaseCommand, CommandError
from django.db import connection, models
from django.utils._os import safe_join

# Page-view counters change all day; a change in these alone doesn't count as an edit.
COUNTERS = {"views", "view_count", "views_count", "total_views", "hits"}


def backup_file():
    default = Path(settings.BASE_DIR) / "backups" / "blog_backup.jsonl"
    return Path(getattr(settings, "BLOG_BACKUP_FILE", default))


def media_folder():
    return backup_file().parent / "blog_media"


def blog_models():
    names = getattr(settings, "BLOG_BACKUP_MODEL", None)
    if not names:
        found = [m._meta.label for m in apps.get_models()
                 if re.search(r"blog|article|post$", m.__name__, re.I)]
        raise CommandError(
            'Add this line to settings.py: BLOG_BACKUP_MODEL = "app.Model"\n'
            f"Models in this project that look like a blog: {', '.join(found) or 'none'}"
        )
    try:
        return [apps.get_model(n) for n in ([names] if isinstance(names, str) else names)]
    except (LookupError, ValueError) as exc:
        raise CommandError(f"BLOG_BACKUP_MODEL is wrong: {exc}")


def is_account(model):
    """Login accounts and Django's own tables are never written to the backup."""
    return model._meta.label == settings.AUTH_USER_MODEL or model._meta.app_label in ("auth", "contenttypes")


def digest(row):
    """Short fingerprint of a row's content, used to see whether a blog was edited."""
    content = {k: v for k, v in row["fields"].items() if k not in COUNTERS}
    return hashlib.sha256(json.dumps(content, sort_keys=True).encode()).digest()


def read_fingerprints():
    """{(model, id): fingerprint} of the latest version of every row in the file."""
    saved, bad = {}, 0
    path = backup_file()
    if path.is_file():
        with open(path, "rb") as fh:
            for line in fh:
                if line.strip():
                    try:
                        row = json.loads(line)
                        saved[row["model"], str(row["pk"])] = digest(row)
                    except (ValueError, KeyError, TypeError, AttributeError):
                        bad += 1  # e.g. a half-written line after a power cut
    return saved, bad


def with_links(obj, seen):
    """Yield obj after the categories, authors and tags it points to, each only once."""
    key = (obj._meta.label_lower, str(obj.pk))
    if key in seen or is_account(type(obj)):
        return
    seen.add(key)
    for field in obj._meta.concrete_fields:
        if field.is_relation and getattr(obj, field.attname) is not None:
            target = field.related_model._base_manager.filter(
                **{field.target_field.attname: getattr(obj, field.attname)}).first()
            if target:
                yield from with_links(target, seen)
    for field in obj._meta.many_to_many:
        if hasattr(field, "m2m_db_table"):
            for target in getattr(obj, field.name).all():
                yield from with_links(target, seen)
    yield obj


def all_rows(blogs):
    seen = set()
    for model in blogs:
        for pk in list(model._base_manager.order_by("pk").values_list("pk", flat=True)):
            obj = model._base_manager.filter(pk=pk).first()  # one blog in memory at a time
            if obj:
                yield from with_links(obj, seen)


def open_for_append(path):
    fh = open(path, "ab+")
    if fh.seek(0, os.SEEK_END):
        fh.seek(-1, os.SEEK_END)
        if fh.read(1) != b"\n":  # finish a half-written last line first
            fh.write(b"\n")
    return fh


def images_of(obj):
    """(storage, name) of each upload field, plus images placed inside the text."""
    media = urlparse(settings.MEDIA_URL).path if settings.MEDIA_URL else ""
    in_text = re.compile(re.escape(media) + r"""([^"'\s<>()?#\\]+\.\w{2,5})""") if len(media) > 1 else None
    for field in obj._meta.concrete_fields:
        value = getattr(obj, field.attname)
        if isinstance(field, models.FileField):
            if value:
                yield field.storage, value.name
        elif in_text and isinstance(value, str) and media in value:
            for name in in_text.findall(value):
                yield default_storage, unquote(name)


def copy_image(storage, name):
    """Returns 'copied', 'same' or 'missing'."""
    try:
        if not storage.exists(name):
            return "missing"
        target = Path(safe_join(media_folder(), name))
        if target.is_file() and target.stat().st_size == storage.size(name):
            return "same"
        target.parent.mkdir(parents=True, exist_ok=True)
        part = target.with_name(target.name + ".part")
        with storage.open(name, "rb") as src, open(part, "wb") as dst:
            shutil.copyfileobj(src, dst)
        part.replace(target)
        return "copied"
    except SuspiciousOperation:  # a path that points outside media/
        return "missing"


class Command(BaseCommand):
    help = "Adds new and edited blogs to one backup file and copies their images."
    requires_system_checks = []

    def handle(self, *args, **options):
        blogs = blog_models()
        if connection.vendor != "postgresql":
            raise CommandError(
                f"This database is {connection.vendor}, not PostgreSQL. Nothing was saved. "
                "The blog backup only runs on the live server."
            )
        path = backup_file()
        path.parent.mkdir(parents=True, exist_ok=True)
        saved, bad = read_fingerprints()

        main = blogs[0]._meta.label_lower
        new = updated = related = total = 0
        images = {"copied": 0, "same": 0, "missing": 0}
        checked, missing = set(), []

        with open_for_append(path) as fh:
            for obj in all_rows(blogs):
                label = obj._meta.label_lower
                line = serializers.serialize("jsonl", [obj]).strip()
                old = saved.get((label, str(obj.pk)))
                if old != digest(json.loads(line)):
                    fh.write(line.encode("utf-8") + b"\n")
                    if label != main:
                        related += 1  # category, author, tag or child row
                    elif old is None:
                        new += 1
                    else:
                        updated += 1
                total += label == main
                for storage, name in images_of(obj):
                    if name not in checked:
                        checked.add(name)
                        result = copy_image(storage, name)
                        images[result] += 1
                        if result == "missing":
                            missing.append(name)
            fh.flush()
            os.fsync(fh.fileno())

        self.stdout.write(self.style.SUCCESS(
            f"[{datetime.now():%Y-%m-%d %H:%M}] Blog backup OK: {new} new, {updated} updated "
            f"({total} blogs on the site)" + (f", {related} linked rows" if related else "")
            + f" | images: {images['copied']} copied, {images['same']} already saved"
        ))
        if missing:
            self.stdout.write(self.style.WARNING(
                f"  {len(missing)} image(s) used by blogs are not in media/: "
                + ", ".join(missing[:5]) + (" ..." if len(missing) > 5 else "")))
        if bad:
            self.stdout.write(self.style.WARNING(f"  {bad} damaged line(s) in {path.name} were skipped."))
        children = {r.related_model._meta.label for m in blogs for r in m._meta.related_objects
                    if not r.many_to_many and r.related_model not in blogs}
        if children:
            self.stdout.write(
                f"  Not included: {', '.join(sorted(children))} (add to BLOG_BACKUP_MODEL if you need it)")