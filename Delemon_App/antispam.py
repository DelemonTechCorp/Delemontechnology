"""Spam protection and validation shared by every website form.

check_submission() runs, in order: flood limit per IP, honeypot, fill-time token,
field validation (name, email, phone, text), then the repeat-submission limits.
Call record_success() once an enquiry has been accepted.
"""
import hashlib
import ipaddress
import logging
import re
import time

from django.conf import settings
from django.core import signing
from django.core.cache import caches
from django.core.exceptions import ValidationError
from django.core.validators import validate_email

try:
    import dns.exception
    import dns.resolver
except ImportError:  # the mail-server check is skipped until dnspython is installed
    dns = None

log = logging.getLogger(__name__)

# Limits per visitor IP address
MAX_ATTEMPTS_PER_HOUR = 20      # every POST, including rejected ones
COOLDOWN_SECONDS = 60           # between two accepted enquiries
MAX_PER_HOUR = 3
MAX_PER_DAY = 8
DUPLICATE_SECONDS = 24 * 3600   # the same person sending the same thing again
MIN_FILL_SECONDS = 3            # people cannot fill a form faster than this

TOKEN_SALT = "delemon.form"

DISPOSABLE_DOMAINS = {
    "10minutemail.com", "10minutemail.net", "20minutemail.com", "33mail.com", "burnermail.io",
    "discard.email", "dispostable.com", "emailondeck.com", "fakeinbox.com", "fakemail.net",
    "getairmail.com", "getnada.com", "guerrillamail.com", "guerrillamail.net", "guerrillamail.org",
    "inboxbear.com", "maildrop.cc", "mailinator.com", "mailnesia.com", "mailsac.com", "mintemail.com",
    "moakt.com", "mohmal.com", "mytemp.email", "nada.email", "sharklasers.com", "spam4.me",
    "temp-mail.io", "temp-mail.org", "tempail.com", "tempmail.com", "tempmail.net", "tempmailo.com",
    "throwawaymail.com", "trashmail.com", "trashmail.de", "tmpmail.org", "tmpmail.net", "yopmail.com",
    "yopmail.fr", "yopmail.net", "example.com", "example.org", "test.com",
}

TYPO_DOMAINS = {
    "gmial.com": "gmail.com", "gmai.com": "gmail.com", "gamil.com": "gmail.com", "gnail.com": "gmail.com",
    "gmail.co": "gmail.com", "gmail.con": "gmail.com", "gmail.cm": "gmail.com",
    "hotmial.com": "hotmail.com", "hotmai.com": "hotmail.com", "hotmail.con": "hotmail.com",
    "yaho.com": "yahoo.com", "yahooo.com": "yahoo.com", "yahoo.con": "yahoo.com",
    "outlok.com": "outlook.com", "outlook.con": "outlook.com",
}

LINK_RE = re.compile(r"https?://|www\.|\b[a-z0-9-]+\.(?:ru|xyz|top|click|link|loan|work|cn)\b", re.I)
MARKUP_RE = re.compile(r"<\s*/?\s*[a-z!][^>]*>|\[/?(?:url|link|img)\b", re.I)


class Rejected(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.message = message
        self.status = status


def form_token():
    """Signed time stamp placed in every form."""
    return signing.dumps(int(time.time()), salt=TOKEN_SALT)


def client_ip(request):
    """The visitor's address. Forwarding headers are only believed when a local proxy sent them."""
    header = getattr(settings, "CLIENT_IP_HEADER", "")
    if header and request.META.get(header):
        return request.META[header].split(",")[-1].strip()

    remote = request.META.get("REMOTE_ADDR", "")
    try:
        local = not remote or not ipaddress.ip_address(remote).is_global
    except ValueError:
        local = True
    if local:
        forwarded = request.META.get("HTTP_X_REAL_IP") or request.META.get("HTTP_X_FORWARDED_FOR", "")
        if forwarded:
            return forwarded.split(",")[-1].strip()
    return remote or "unknown"


def _cache():
    return caches["antispam"]


def _key(kind, value):
    return f"{kind}:{hashlib.sha256(value.encode('utf-8')).hexdigest()}"


def _recent(key, window):
    now = time.time()
    return [t for t in _cache().get(key, []) if now - t < window]


def _check_token(request):
    if request.POST.get("hp_url") or request.POST.get("botcheck"):
        raise Rejected("Your message could not be sent.")
    try:
        started = signing.loads(request.POST.get("form_token", ""), salt=TOKEN_SALT)
    except signing.BadSignature:
        raise Rejected("Please refresh the page and try again.")
    if time.time() - started < MIN_FILL_SECONDS:
        raise Rejected("That was very quick. Please wait a few seconds and send again.")


def check_name(name):
    if not 2 <= len(name) <= 80 or not any(c.isalpha() for c in name):
        raise Rejected("Please enter your real name.")
    if LINK_RE.search(name) or MARKUP_RE.search(name) or sum(c.isdigit() for c in name) > 3:
        raise Rejected("Please enter your name without links or numbers.")


def _domain_accepts_mail(domain):
    """False only when DNS says for certain that the domain cannot receive email."""
    if dns is None:
        return True
    resolver = dns.resolver.Resolver()
    resolver.lifetime = resolver.timeout = 4
    try:
        for record_type in ("MX", "A"):
            try:
                answer = resolver.resolve(domain, record_type)
            except dns.resolver.NoAnswer:
                continue
            # a single "." mail server means the domain refuses all email
            return not (record_type == "MX" and all(str(r.exchange) == "." for r in answer))
        return False
    except dns.resolver.NXDOMAIN:
        return False
    except dns.exception.DNSException as exc:
        log.warning("Mail check skipped for %s: %s", domain, exc)
        return True


def check_email(email):
    try:
        validate_email(email)
    except ValidationError:
        raise Rejected("Please enter a valid email address.")
    domain = email.rsplit("@", 1)[1].lower()
    if domain in TYPO_DOMAINS:
        raise Rejected(f"Please check your email address. Did you mean @{TYPO_DOMAINS[domain]}?")
    if domain in DISPOSABLE_DOMAINS:
        raise Rejected("Temporary email addresses are not accepted. Please use your own email.")
    if not _domain_accepts_mail(domain):
        raise Rejected("That email domain cannot receive mail. Please check the address.")


def check_phone(phone):
    """Returns the number with spaces and punctuation removed."""
    error = Rejected("Please enter a valid phone number, for example +971 50 123 4567.")
    if not re.fullmatch(r"\+?[0-9 ()\-.]+", phone):
        raise error
    digits = re.sub(r"\D", "", phone)
    if digits.startswith("00"):
        digits, phone = digits[2:], "+"

    # UAE numbers have a fixed shape
    uae = None
    if digits.startswith("971"):
        uae = digits[3:].lstrip("0")
    elif digits.startswith("05") and not phone.startswith("+"):
        uae = digits[1:]
    if uae is not None:
        if not re.fullmatch(r"5[024568]\d{7}|[234679]\d{7}|[68]00\d{2,7}", uae):
            raise error
        digits = "971" + uae
    elif not 8 <= len(digits) <= 15:
        raise error

    tail = digits[-8:]
    if len(set(tail)) <= 2 or tail in "01234567890123456789" or tail in "98765432109876543210":
        raise error
    return ("+" if phone.startswith("+") or uae is not None else "") + digits


def check_text(value, links_allowed=0):
    if MARKUP_RE.search(value) or len(LINK_RE.findall(value)) > links_allowed:
        raise Rejected("Please remove links and code from your message.")


def check_submission(request, *, name, email, phone, short_texts=(), message="", require_name=True):
    """Raise Rejected if the submission should not be accepted. Returns the cleaned phone number."""
    ip = client_ip(request)

    attempts_key = _key("attempts", ip)
    attempts = _recent(attempts_key, 3600)
    if len(attempts) >= MAX_ATTEMPTS_PER_HOUR:
        raise Rejected("Too many attempts. Please try again later or message us on WhatsApp.", 429)
    _cache().set(attempts_key, attempts + [time.time()], 3600)

    _check_token(request)

    if require_name or name:
        check_name(name)
    if not email and not phone:
        raise Rejected("Please enter your email address or phone number.")
    if phone:
        phone = check_phone(phone)
    for value in short_texts:
        check_text(value)
    check_text(message, links_allowed=2)
    if email:
        check_email(email)

    sent = _recent(_key("sent", ip), 24 * 3600)
    now = time.time()
    if sent and now - sent[-1] < COOLDOWN_SECONDS:
        raise Rejected("We have just received your request. Please wait a minute before sending another.", 429)
    if len([t for t in sent if now - t < 3600]) >= MAX_PER_HOUR or len(sent) >= MAX_PER_DAY:
        raise Rejected("You have sent several requests already. We will be in touch, or message us on WhatsApp.", 429)
    if _cache().get(_duplicate_key(email, phone, message, short_texts)):
        raise Rejected("We have already received this request. Our team will contact you.", 429)
    return phone


def _duplicate_key(email, phone, message, short_texts):
    return _key("same", "|".join([email, phone, message, *short_texts]).lower())


def record_success(request, *, email, phone, message="", short_texts=()):
    key = _key("sent", client_ip(request))
    _cache().set(key, _recent(key, 24 * 3600) + [time.time()], 24 * 3600)
    _cache().set(_duplicate_key(email, phone, message, short_texts), 1, DUPLICATE_SECONDS)
