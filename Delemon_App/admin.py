from django import forms
from django.contrib import admin
from django.db import models
from django.utils.text import slugify
from .models import *
from import_export.admin import ExportMixin, ImportExportModelAdmin
from import_export import resources

class UniqueSlugForm(forms.ModelForm):
    """Show a "duplicate slug" message on the form instead of a server error.
    An empty slug is filled from the title and checked the same way."""

    def clean(self):
        data = super().clean()
        if "slug" not in data:          # the slug box already has its own error
            return data
        model = self._meta.model
        size = model._meta.get_field("slug").max_length
        slug = data["slug"] or slugify(data.get("title", ""))[:size].strip("-")
        if not slug:
            self.add_error("slug", "Enter a slug (it could not be made from the title).")
        elif model.objects.filter(slug=slug).exclude(pk=self.instance.pk).exists():
            self.add_error("slug", f"Duplicate slug: '{slug}' is already used. "
                                   "Enter a different slug.")
        else:
            data["slug"] = slug
        return data


class FAQInline(admin.TabularInline):
    model = FAQ
    extra = 1
class BlogResource(resources.ModelResource):
    class Meta:
        model = Blog

# Blog admin with import/export and inline FAQ


class TeamModelAdmin(admin.ModelAdmin):
    list_display = ('name', 'display_order', 'designation', 'post', 'profileimage_display')
    list_editable = ('display_order',)
    list_filter = ('designation',)
    search_fields = ('name', 'designation')
    ordering = (models.F('display_order').asc(nulls_last=True), 'name')

    def profileimage_display(self, obj):
        if obj.profileimage:
            return obj.profileimage.url
        return "No Image"
    profileimage_display.short_description = 'Profile Image'

admin.site.register(TeamModel, TeamModelAdmin)

@admin.register(Keyword)
class KeywordAdmin(admin.ModelAdmin):
    list_display = ('word', 'url')  # Display keyword and URL in the admin list view
    search_fields = ('word',)  # Enable search by keyword
    ordering = ('word',)  # Order keywords alphabetically


# News Admin
@admin.register(News)
class NewsAdmin(admin.ModelAdmin):
    form = UniqueSlugForm
    list_display = ('title', 'published_date', 'is_published')  # Display these fields in the list view
    list_filter = ('is_published', 'published_date')  # Add filters for "is_published" and "published_date"
    search_fields = ('title', 'content')  # Enable search functionality for title and content
    prepopulated_fields = {'slug': ('title',)}  # Auto-populate slug from title
    readonly_fields = ('formatted_content',)  # Display formatted content as a readonly field
    fields = ('title', 'slug', 'content', 'image', 'is_published', 'published_date', 'formatted_content')
    ordering = ('-published_date',)  # Order by newest articles first

    def formatted_content(self, obj):
        """
        Display the formatted content (preview with links and HTML formatting) in the admin panel.
        """
        return obj.formatted_content()

    formatted_content.short_description = "Formatted Content (Preview)"

class ContactRequestAdmin(admin.ModelAdmin):
    list_display = ('name', 'email', 'mobile', 'company', 'service', 'created_at')

admin.site.register(ContactRequest, ContactRequestAdmin)

@admin.register(Blog)
class BlogAdmin(ImportExportModelAdmin):
    form = UniqueSlugForm
    resource_class = BlogResource
    list_display = ('title', 'created_at')
    search_fields = ('title',)
    inlines = [FAQInline]