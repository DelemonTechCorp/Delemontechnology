"""
Daily backup of the blogs and their images. Runs on PostgreSQL (the live server) only;
on a local SQLite database it stops without saving anything.

    python manage.py backup_blogs

Writes to the project's backups/ folder:
    blog_backup.jsonl    one single file; new and edited blogs are added at the end
    blog_media/          a copy of every image the blogs use (same sub-folders as media/)

settings.py needs one line, with your own app and model name:
    BLOG_BACKUP_MODEL = "main.BlogPost"
If blogs have child tables, use a list with the blog first:
    BLOG_BACKUP_MODEL = ["main.BlogPost", "main.BlogImage"]
"""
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


def read_backup():
    """Latest version of every row in the file, as {(model, id): row}, in file order."""
    rows, bad = {}, 0
    path = backup_file()
    if path.is_file():
        with open(path, encoding="utf-8") as fh:
            for line in fh:
                if line.strip():
                    try:
                        row = json.loads(line)
                        rows[row["model"], str(row["pk"])] = row
                    except (ValueError, KeyError, TypeError):
                        bad += 1  # e.g. a half-written line after a power cut
    return rows, bad


def content_of(row):
    return {k: v for k, v in row["fields"].items() if k not in COUNTERS}


def collect(obj, found):
    """Add obj to found, after the categories, authors and tags it points to."""
    key = (obj._meta.label_lower, str(obj.pk))
    if key in found or is_account(type(obj)):
        return
    found[key] = None  # reserves the key, so circular links can't loop
    for field in obj._meta.concrete_fields:
        if field.is_relation and getattr(obj, field.attname) is not None:
            target = field.related_model._base_manager.filter(
                **{field.target_field.attname: getattr(obj, field.attname)}).first()
            if target:
                collect(target, found)
    for field in obj._meta.many_to_many:
        if hasattr(field, "m2m_db_table"):
            for target in getattr(obj, field.name).all():
                collect(target, found)
    del found[key]  # re-insert, so it comes after everything it needs
    found[key] = obj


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
        saved, bad = read_backup()

        found = {}
        for model in blogs:
            for obj in model._base_manager.order_by("pk"):
                collect(obj, found)

        new = updated = related = 0
        lines, images = [], {"copied": 0, "same": 0, "missing": 0}
        seen, missing = set(), []
        main = blogs[0]._meta.label_lower
        for key, obj in found.items():
            line = serializers.serialize("jsonl", [obj]).strip()
            old = saved.get(key)
            if old is None or content_of(old) != content_of(json.loads(line)):
                lines.append(line)
                if key[0] != main:
                    related += 1  # category, author, tag or child row
                elif old is None:
                    new += 1
                else:
                    updated += 1
            for storage, name in images_of(obj):
                if name not in seen:
                    seen.add(name)
                    result = copy_image(storage, name)
                    images[result] += 1
                    if result == "missing":
                        missing.append(name)

        if lines:
            with open(path, "ab+") as fh:
                if fh.seek(0, os.SEEK_END):
                    fh.seek(-1, os.SEEK_END)
                    if fh.read(1) != b"\n":  # finish a half-written last line first
                        fh.write(b"\n")
                fh.write(("\n".join(lines) + "\n").encode("utf-8"))
                fh.flush()
                os.fsync(fh.fileno())

        total = sum(key[0] == main for key in found)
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