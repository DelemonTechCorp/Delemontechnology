from html import unescape

from django import template
from django.utils.html import strip_tags

register = template.Library()

OFFICIAL_PROFILES = {
    "facebook": "https://www.facebook.com/profile.php?id=61554857870065",
    "linkedin": "https://www.linkedin.com/company/delemon-technology/",
}


@register.filter
def plaintext(value):
    """Rich-text content as plain words, so excerpts don't show &#39; and friends."""
    return unescape(strip_tags(value or ""))


@register.filter
def social_url(url, network):
    """Point any hand-typed Delemon company profile at the real page."""
    official = OFFICIAL_PROFILES.get(str(network).lower())
    if official and "delemon" in str(url).lower():
        return official
    return url
