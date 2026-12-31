from datetime import timedelta

from django.conf import settings
from django.utils import timezone
from django.utils.text import slugify

from Delemon_App.models import Blog
from blog_automation.models import GeneratedBlog


def unique_slug(text):
    size = Blog._meta.get_field("slug").max_length
    base = slugify(text)[:size - 6].strip("-") or "blog"   # room for "-2", "-3"...
    slug, n = base, 1
    while Blog.objects.filter(slug=slug).exists():
        n += 1
        slug = f"{base}-{n}"
    return slug


def _make_live(gb):
    """Create or update the website Blog (this is what makes it visible)."""
    blog = gb.published_blog
    if blog is None:
        blog = Blog(slug=unique_slug(gb.slug or gb.title))
        # your Blog requires these fields
        blog.author_name = getattr(settings, "BLOG_AUTHOR", "Admin")
        blog.author_image = settings.BLOG_DEFAULT_AUTHOR_IMAGE
        blog.image = settings.BLOG_DEFAULT_IMAGE

    blog.title = gb.title[:255]
    blog.content = gb.content
    blog.seo_Title = gb.meta_title
    blog.seo_Description = gb.meta_description
    if gb.image:
        blog.image = gb.image.name
       # add these
    if gb.author_name:
        blog.author_name = gb.author_name
    if gb.author_image:
        blog.author_image = gb.author_image.name
    blog.save()

    if gb.published_blog_id != blog.pk:
        gb.published_blog = blog
        gb.save(update_fields=["published_blog"])
    return blog


def _take_offline(gb):
    """Remove the website Blog. The article stays safe in Generated Blogs."""
    blog = gb.published_blog
    if blog is not None:
        blog.delete()
        gb.published_blog = None
    return None


def sync_to_blog(gb):
    """Called when the admin saves a Generated Blog.
    Published -> live now. Scheduled -> live later (see publish_due).
    Draft / Rejected -> not on the website."""
    now = timezone.now()

    if gb.status == GeneratedBlog.STATUS_PUBLISHED:
        return _make_live(gb)

    if gb.status == GeneratedBlog.STATUS_SCHEDULED:
        when = gb.planned_publish_at
        if not when or when <= now:
            when = now + timedelta(minutes=5)
        gb.planned_publish_at = when
        gb.save(update_fields=["planned_publish_at"])
        return _take_offline(gb)

    return _take_offline(gb)


def publish_due():
    """Put scheduled blogs live once their planned time has passed."""
    count = 0
    due = GeneratedBlog.objects.filter(
        status=GeneratedBlog.STATUS_SCHEDULED,
        planned_publish_at__lte=timezone.now(),
        published_blog__isnull=True,
    )
    for gb in due:
        _make_live(gb)
        gb.status = GeneratedBlog.STATUS_PUBLISHED
        gb.save(update_fields=["status"])
        count += 1
    return count
