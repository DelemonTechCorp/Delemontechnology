import os
import subprocess
import sys

from django import forms
from django.conf import settings
from django.contrib import admin, messages
from django.db import transaction
from django.shortcuts import redirect
from django.urls import path, reverse
from django.utils import timezone
from django.views.decorators.http import require_POST

from Delemon_App.models import Blog
from .models import TopicBatch, Topic, GeneratedBlog
from .services.publisher import sync_to_blog
from .services.slots import is_running, log_tail, next_free_slot


# ---------- Topic batches and topics ----------

class BatchForm(forms.ModelForm):
    bulk_topics = forms.CharField(
        widget=forms.Textarea(attrs={"rows": 15}), required=False,
        help_text="One topic per line. Paste the whole month here.")

    class Meta:
        model = TopicBatch
        fields = "__all__"


class TopicInline(admin.TabularInline):
    model = Topic
    extra = 0
    fields = ("title", "status", "planned_publish_at", "error")
    readonly_fields = ("status", "planned_publish_at", "error")


@admin.register(TopicBatch)
class TopicBatchAdmin(admin.ModelAdmin):
    form = BatchForm
    list_display = ("name", "daily_limit", "is_active")
    inlines = [TopicInline]

    def save_model(self, request, obj, form, change):
        super().save_model(request, obj, form, change)
        lines = [l.strip() for l in form.cleaned_data["bulk_topics"].splitlines() if l.strip()]
        Topic.objects.bulk_create([Topic(batch=obj, title=t[:255]) for t in lines])


@admin.action(description="Reset selected topics to pending (regenerate)")
def reset_topics(modeladmin, request, qs):
    # topics that already have a review item are skipped to avoid duplicates
    n = qs.filter(generated__isnull=True).update(
        status="pending", error="", planned_publish_at=None)
    messages.success(request, f"{n} topic(s) reset.")


@admin.register(Topic)
class TopicAdmin(admin.ModelAdmin):
    list_display = ("title", "batch", "status", "planned_publish_at", "has_review_item")
    list_filter = ("status", "batch")
    search_fields = ("title",)
    actions = [reset_topics]

    @admin.display(boolean=True, description="Generated")
    def has_review_item(self, obj):
        return hasattr(obj, "generated")


# ---------- Review queue ----------
# Generated blogs arrive here as "Draft". The admin reviews/edits one, changes
# Status to "Published" (or "Scheduled") and saves: the website Blog is then
# created or updated to match. Moving it back to Draft/Rejected takes it off
# the website again.

def _set_status(request, qs, status):
    ok = 0
    for gb in qs:
        gb.status = status
        gb.save(update_fields=["status"])
        try:
            with transaction.atomic():
                sync_to_blog(gb)
            ok += 1
        except Exception as e:
            gb.status = GeneratedBlog.STATUS_DRAFT
            gb.save(update_fields=["status"])
            messages.error(request, f"{gb.title}: {e}")
    if ok:
        messages.success(request, f"{ok} blog(s) set to '{status}'.")


@admin.action(description="Publish selected on the website now")
def publish_now(modeladmin, request, qs):
    _set_status(request, qs, GeneratedBlog.STATUS_PUBLISHED)


@admin.action(description="Schedule selected for their planned time")
def schedule_selected(modeladmin, request, qs):
    _set_status(request, qs, GeneratedBlog.STATUS_SCHEDULED)


@admin.action(description="Reject selected (removes them from the website)")
def reject(modeladmin, request, qs):
    _set_status(request, qs, GeneratedBlog.STATUS_REJECTED)


def start_generation_in_background():
    """Run `daily_generate --next-free-day` as its own process: one run takes
    minutes, far longer than a web request may last. Its output goes to the
    server log (gunicorn / DigitalOcean) and to logs/blog_generate.log."""
    kwargs = {}
    if os.name == "nt":
        kwargs["creationflags"] = (subprocess.CREATE_NEW_PROCESS_GROUP
                                   | subprocess.CREATE_NO_WINDOW)
    else:
        kwargs["start_new_session"] = True
    return subprocess.Popen(
        [sys.executable, "-u", str(settings.BASE_DIR / "manage.py"),
         "daily_generate", "--next-free-day"],
        cwd=settings.BASE_DIR, stdin=subprocess.DEVNULL,
        env={**os.environ, "PYTHONIOENCODING": "utf-8", "PYTHONUNBUFFERED": "1"},
        **kwargs)


class GeneratedBlogForm(forms.ModelForm):
    def clean_slug(self):
        slug = self.cleaned_data.get("slug", "")
        if slug and not self.instance.published_blog_id:
            size = Blog._meta.get_field("slug").max_length
            if len(slug) > size:
                raise forms.ValidationError(f"Slug is too long (maximum {size} characters).")
            if Blog.objects.filter(slug=slug).exists():
                raise forms.ValidationError(
                    f"Duplicate slug: '{slug}' is already used by a website blog. "
                    "Enter a different slug.")
        return slug


@admin.register(GeneratedBlog)
class GeneratedBlogAdmin(admin.ModelAdmin):
    form = GeneratedBlogForm
    change_list_template = "admin/blog_automation/generatedblog/change_list.html"
    list_display = ("title", "primary_keyword", "status", "created_at",
                    "planned_publish_at", "blog_status")
    list_filter = ("status",)
    search_fields = ("title", "primary_keyword", "content")
    readonly_fields = ("topic", "published_blog", "created_at", "keyword_data")
    actions = [publish_now, schedule_selected, reject]

    def get_urls(self):
        return [
            path("generate-next/",
                 self.admin_site.admin_view(require_POST(self.generate_next_view)),
                 name="blog_automation_generatedblog_generate_next"),
        ] + super().get_urls()

    def changelist_view(self, request, extra_context=None):
        extra_context = extra_context or {}
        extra_context["generation_running"] = is_running()
        if request.user.is_superuser:
            extra_context["generation_log"] = log_tail()
        return super().changelist_view(request, extra_context)

    def generate_next_view(self, request):
        back = reverse("admin:blog_automation_generatedblog_changelist")
        if not self.has_add_permission(request):
            messages.error(request, "You don't have permission to generate blogs.")
            return redirect(back)
        if is_running():
            messages.warning(request, "A blog generation is already running. "
                                      "Refresh this page in a few minutes.")
            return redirect(back)

        plans = []
        for batch in TopicBatch.objects.filter(is_active=True):
            pending = batch.topics.filter(status="pending").count()
            if pending:
                slot = timezone.localtime(next_free_slot(batch))
                plans.append(f"{batch.name}: {min(pending, batch.daily_limit)} "
                             f"blog(s) for {slot:%d %b %Y}")
        if not plans:
            messages.warning(request, "No pending topics in any active topic batch. "
                                      "Add topics to a Topic batch first.")
            return redirect(back)

        try:
            proc = start_generation_in_background()
        except Exception as e:
            messages.error(request, f"Could not start generation: {e}")
            return redirect(back)
        messages.success(request, f"Generation started, process {proc.pid} ("
                         + "; ".join(plans) + "). About 15-60 seconds per blog; "
                         "refresh this page to follow the log below.")
        return redirect(back)

    @admin.display(description="Website Blog")
    def blog_status(self, obj):
        return "Live" if obj.published_blog else "-"

    def save_model(self, request, obj, form, change):
        super().save_model(request, obj, form, change)
        try:
            with transaction.atomic():
                sync_to_blog(obj)
        except Exception as e:
            obj.status = GeneratedBlog.STATUS_DRAFT
            obj.save(update_fields=["status"])
            messages.error(request, f"Could not update the website Blog: {e}")
            return

        if obj.status == GeneratedBlog.STATUS_PUBLISHED:
            messages.success(request, "Live on the website.")
        elif obj.status == GeneratedBlog.STATUS_SCHEDULED:
            messages.success(request, "Scheduled: it goes live on "
                             f"{timezone.localtime(obj.planned_publish_at):%d %b %Y %H:%M}.")
        else:
            messages.success(request, "Not on the website (draft/rejected).")