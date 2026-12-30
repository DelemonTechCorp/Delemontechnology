import re
from collections import Counter
from functools import lru_cache

from django.template.loader import get_template

from . import antispam


@lru_cache(maxsize=1)
def _count_services():
    """Count the cards in the Services directory, so no page hard-codes a total."""
    source = get_template('main/services.html').template.source
    by_category = Counter(re.findall(r'data-dt-filter-item data-cat="(\w+)"', source))
    return {**by_category, 'total': sum(by_category.values()), 'areas': len(by_category)}


def service_counts(request):
    return {'service_counts': _count_services}


def form_guard(request):
    return {'form_token': antispam.form_token}
