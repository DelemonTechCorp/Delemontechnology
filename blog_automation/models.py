from django.db import models
from django_ckeditor_5.fields import CKEditor5Field


class TopicBatch(models.Model):
    name = models.CharField(max_length=120)
    daily_limit = models.PositiveSmallIntegerField(default=3)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name


class Topic(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending"
        PROCESSING = "processing"
        DONE = "done"
        FAILED = "failed"

    batch = models.ForeignKey(TopicBatch, on_delete=models.CASCADE, related_name="topics")
    title = models.CharField(max_length=255)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.PENDING)
    error = models.TextField(blank=True)
    planned_publish_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return self.title


class GeneratedBlog(models.Model):
    # The status picked here is mirrored onto the website Blog on save:
    #   draft     -> not on the website (generated items start here)
    #   published -> live on the website now
    #   scheduled -> goes live at planned_publish_at
    #   rejected  -> not on the website
    STATUS_DRAFT = "draft"
    STATUS_PUBLISHED = "published"
    STATUS_SCHEDULED = "scheduled"
    STATUS_REJECTED = "rejected"
    STATUS_CHOICES = [
        (STATUS_DRAFT, "Draft (awaiting review)"),
        (STATUS_PUBLISHED, "Published (live on website)"),
        (STATUS_SCHEDULED, "Scheduled (goes live at planned time)"),
        (STATUS_REJECTED, "Rejected"),
    ]

    topic = models.OneToOneField(Topic, null=True, blank=True,
                                 on_delete=models.SET_NULL, related_name="generated")
    title = models.CharField(max_length=200)
    slug = models.SlugField(max_length=200, blank=True,
                            help_text="Optional. Leave empty to generate from the title.")
    author_name = models.CharField(max_length=100, blank=True)   # add this
    author_image = models.ImageField(upload_to="generated_author_images/", blank=True, null=True)
    content = CKEditor5Field("Content", config_name="default")
    image = models.ImageField(upload_to="generated_blog_images/", blank=True, null=True)
    meta_title = models.TextField(blank=True)
    meta_description = models.TextField(blank=True)

    primary_keyword = models.CharField(max_length=120, blank=True)
    secondary_keywords = models.JSONField(default=list, blank=True)
    keyword_data = models.JSONField(default=dict, blank=True)

    status = models.CharField(max_length=10, choices=STATUS_CHOICES,
                              default=STATUS_DRAFT, db_index=True,
                              help_text="Change to 'Published' and save to put this "
                                        "blog on the website.")
    planned_publish_at = models.DateTimeField(null=True, blank=True,
                                              help_text="Used only when status is 'Scheduled'.")
    published_blog = models.OneToOneField("Delemon_App.Blog", null=True, blank=True,
                                          on_delete=models.SET_NULL, related_name="generated_source")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.title