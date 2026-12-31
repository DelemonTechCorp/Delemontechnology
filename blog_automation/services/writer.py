import logging
import re
from concurrent.futures import ThreadPoolExecutor

import bleach
from bs4 import BeautifulSoup
from django.conf import settings

from .keywords import BANNED          # one shared list of India-specific terms
from .llm import chat as _chat, chat_json

FENCE = re.compile(r"^```[a-zA-Z]*\s*|\s*```$")


def chat(prompt, **kw):
    """LLM text with any ```html fences removed (they would show up as text)."""
    return FENCE.sub("", _chat(prompt, **kw).strip())


log = logging.getLogger(__name__)


# ---------- settings (read from settings.py, with safe defaults) ----------
AUDIENCE = getattr(settings, "BLOG_AUDIENCE", "business owners in the UAE")
MARKET_TEXT = getattr(settings, "BLOG_MARKET", "UAE (Dubai, Abu Dhabi, Sharjah).")
COMPANY = getattr(settings, "BLOG_COMPANY", "")
LINKS = getattr(settings, "BLOG_SERVICE_LINKS", {})
BLOCK_INDIA = getattr(settings, "BLOG_BLOCK_INDIA", True)

# ---------- length ----------
TRIES = 3
MIN_WORDS = 1000
MAX_WORDS = 1200
TARGET_WORDS = 1100      # goal when rewriting a too-long or too-short article
PROMPT_TARGET = 1050 
STRICT_LENGTH = False     # goal in the first draft
INTRO_WORDS, CONCLUSION_WORDS, FAQ_WORDS = 100, 80, 40

ALLOWED = ["h2", "h3", "p", "ul", "ol", "li", "strong", "em", "a", "table",
           "thead", "tbody", "tr", "th", "td", "blockquote"]

RULES = ("Output clean HTML only (p, ul, li, strong, h3, table allowed). "
         "No <h1>, no markdown, no keyword stuffing. Do not invent statistics, "
         "dates or quotes. Practical, human tone with examples. "
         f"The complete article must be between {MIN_WORDS} and {MAX_WORDS} words, "
         "including the introduction, headings, body, conclusion and FAQ answers. "
         f"Audience: {AUDIENCE}. "
         "Match the angle to the topic and use a real estate angle only when the "
         f"topic is about property. Target market: {MARKET_TEXT} "
         "Use UAE laws, authorities and locations where relevant. "
         "If you are unsure of a rule or figure, describe it in general terms "
         "instead of guessing. "
         "Never mention prices, pricing, costs, fees, packages, discounts, "
         "budgets or any amount of money. Do not use AED figures.")

if BLOCK_INDIA:
    RULES += (" Never mention India, Indian cities or states, rupees, "
              "lakhs/crores, GST or Indian regulations.")

if LINKS:
    _links = "; ".join(f"{k} -> {v}" for k, v in LINKS.items())
    RULES += (f" Add at most 3 links in the article, only to these pages, using the "
              f"exact URL and natural anchor text: {_links}. Never invent other links.")

if COMPANY:
    RULES += (f" In the conclusion you may mention {COMPANY} once, naturally, "
              f"with no hard sales pitch.")

MARKET = f"Target market: {MARKET_TEXT}"

PRICE = re.compile(
    r"\b(aed|usd|dhs?|dirhams?)\s?\d|\d[\d,.]*\s?(aed|usd|dirhams?|million)\b"
    r"|[$€£]\s?\d|\bpric(?:e|es|ed|ing)\b", re.I)


# A year is used only when the topic title mentions it
_Y = r"20[1-4]\d"
YEAR = re.compile(
    rf"\s*\(\s*{_Y}(?:\s*[-\u2013]\s*{_Y})?\s*\)"
    rf"|(?:\b(?:in|for|of|during|since|by|from|until)\s+(?:the\s+year\s+)?)?"
    rf"(?<![\d,./])\b{_Y}\b(?:\s*[-\u2013]\s*{_Y}\b)?(?![,.]?\d)"
    rf"(?!\s?(?:%|sq\b|units\b|leads\b|visitors\b|words\b))", re.I)


def _topic_years(topic):
    return list(dict.fromkeys(re.findall(rf"\b{_Y}\b", topic)))


def _year_rule(topic):
    years = _topic_years(topic)
    if years:
        return (f" The topic is about {', '.join(years)}: use this year in the title "
                f"and naturally in the content. Do not mention any other year.")
    return " Do not mention any year anywhere."


def _strip_years(text, allowed):
    """Remove years the topic did not mention."""
    def repl(m):
        return m[0] if set(re.findall(_Y, m[0])) <= set(allowed) else ""

    new = YEAR.sub(repl, text)
    if new == text:
        return text
    new = re.sub(r" {2,}", " ", new)
    new = re.sub(r" +([,.;:!?])", r"\1", new)
    return re.sub(r"(^|[.!?]\s+),\s*(\w)", lambda m: m[1] + m[2].upper(), new)


def _strip_years_html(html, allowed):
    soup = BeautifulSoup(html, "html.parser")
    for node in soup.find_all(string=YEAR):     # text only, never link addresses
        node.replace_with(_strip_years(str(node), allowed))
    return str(soup)


# ---------- helpers ----------
def _count_words(html):
    text = BeautifulSoup(html, "html.parser").get_text(" ", strip=True)
    return len(re.findall(r"\b[\w'-]+\b", text))


def _clean(html):
    return bleach.clean(html, tags=ALLOWED, attributes={"a": ["href"]}, strip=True)


def _trim_to_limit(html):
    """Last resort: drop the last paragraph of the longest body section
    until the article is within MAX_WORDS."""
    soup = BeautifulSoup(html, "html.parser")
    sections, current = [], None
    for n in soup.contents:
        name = getattr(n, "name", None)
        if not name:
            continue
        if name == "h2":
            title = n.get_text(" ", strip=True).lower()
            current = {"skip": title.startswith(("conclusion", "frequently")),
                       "items": []}
            sections.append(current)
        elif current is not None:
            current["items"].append(n)

    while _count_words(str(soup)) > MAX_WORDS:
        body = [s for s in sections if not s["skip"]
                and sum(1 for i in s["items"] if i.name == "p") > 1]
        if not body:
            break
        biggest = max(body, key=lambda s: sum(_count_words(str(i)) for i in s["items"]))
        last_p = [i for i in biggest["items"] if i.name == "p"][-1]
        biggest["items"].remove(last_p)
        last_p.decompose()
    return str(soup)


def _enforce_word_range(html):
    """Try to reach MIN_WORDS-MAX_WORDS. Never stops generation: if the model
    still misses the range, the closest version is kept."""
    def gap(h):
        n = _count_words(h)
        return max(MIN_WORDS - n, n - MAX_WORDS, 0)

    best = html
    for _ in range(TRIES):
        n = _count_words(best)
        if not gap(best):
            return best
        if n > MAX_WORDS:
            task = (f"This HTML article has {n} words, which is too long. Rewrite it "
                    f"to about {TARGET_WORDS} words (never more than {MAX_WORDS}). "
                    f"Keep every heading, but make each body section much shorter "
                    f"and shorten the introduction and FAQ answers.")
        else:
            need = TARGET_WORDS - n
            task = (f"This HTML article has {n} words, which is too short. Add about "
                    f"{need} more words: write one or two extra paragraphs in each "
                    f"body section (not in the introduction, conclusion or FAQ), "
                    f"with practical detail. The final article must be about "
                    f"{TARGET_WORDS} words and never fewer than {MIN_WORDS}.")
        try:
            new = _clean(chat(f"{task} Keep the FAQ section and valid HTML. Do not add "
                              f"prices, money amounts, statistics or dates. "
                              f"Return HTML only.\n\n{best}", max_tokens=3000))
        except Exception as e:
            log.warning("Length rewrite failed, keeping the article: %s", e)
            break
        if not BANNED.search(new) and gap(new) < gap(best):
            best = new

    if _count_words(best) > MAX_WORDS:
        best = _trim_to_limit(best)
    if gap(best):
        log.warning("Article kept with %s words (wanted %s-%s).",
                    _count_words(best), MIN_WORDS, MAX_WORDS)
    return best


def _only_known_links(html):
    """Keep links only to the pages listed in BLOG_SERVICE_LINKS."""
    allowed = {u.rstrip("/") for u in LINKS.values()}
    soup = BeautifulSoup(html, "html.parser")
    for a in soup.find_all("a"):
        if (a.get("href") or "").rstrip("/") not in allowed:
            a.unwrap()          # keep the text, drop the link
    return str(soup)


def _uae_text(text):
    """Short fields (topic, title, headings): swap India terms for UAE ones."""
    def repl(m):
        word = m[0].lower()
        if word == "gst":
            return "VAT"
        if word.startswith(("nri", "inr", "rupee", "lakh", "crore")) or word == "\u20b9":
            return ""
        return "UAE"

    if not BANNED.search(text):
        return text
    new = BANNED.sub(repl, text)
    new = re.sub(r"\bUAE(?:(?:\s*,\s*|\s+and\s+|\s+)UAE\b)+", "UAE", new)
    return re.sub(r" {2,}", " ", new).strip()


def _localise(html):
    """If the article mentions India, have it rewritten with UAE content.
    Anything still left is removed, and the length step then tops it up."""
    for _ in range(TRIES):
        if not BANNED.search(html):
            return html
        try:
            new = _clean(chat("This HTML article refers to India. Rewrite those parts with "
                              "content about the UAE (Dubai, Abu Dhabi, Sharjah): UAE buyers, "
                              "places, laws and authorities. Never mention India, Indian "
                              "places, rupees, GST or prices. Keep every heading and the same "
                              f"length. Return HTML only.\n\n{html}", max_tokens=3000))
        except Exception as e:
            log.warning("UAE rewrite failed, removing the sentences instead: %s", e)
            break
        if _count_words(new) >= _count_words(html) * 0.7:     # not a cut-off reply
            html = new
    return _strip(html, BANNED)


# ---------- planning ----------
def _plan_once(topic, data):
    p = chat_json(f"""
Topic: {topic}
{MARKET}
Google autocomplete suggestions, most to least popular: {data['candidates']}
Google Trends top related queries: {data['trends_top']}
Google Trends rising queries: {data['trends_rising']}

Pick the keywords people most likely search. Prefer higher-ranked suggestions,
rising queries and clear intent. If the lists are empty, choose sensible
keywords for the topic yourself.
Do not choose keywords, headings or FAQs about price, cost or fees.
{_year_rule(topic)}
Return JSON with exactly these keys:
{{"title": "SEO title under 60 chars, Title Case, main keyword first, e.g. 'Property Website SEO Optimization in Dubai'",
  "meta_title": "max 60 chars",
  "meta_description": "max 155 chars, includes the primary keyword",
  "primary_keyword": "...",
  "secondary_keywords": ["5-8 items"],
  "intent": "informational or commercial",
  "outline": ["5-6 H2 headings in order, without Introduction/Conclusion/FAQ"],
  "faqs": ["5 questions people ask about this topic"]}}
""")
    # the model sometimes drops a key; fall back instead of failing the topic
    p["title"] = str(p.get("title") or topic).strip()
    p["primary_keyword"] = str(p.get("primary_keyword") or topic).strip()
    p["outline"] = [str(h) for h in (p.get("outline") or [])][:6]
    p["secondary_keywords"] = [str(k) for k in (p.get("secondary_keywords") or [])][:8]
    p["faqs"] = [str(q) for q in (p.get("faqs") or [])][:5]
    p["meta_title"] = str(p.get("meta_title") or p["title"])[:68]
    p["meta_description"] = str(p.get("meta_description") or "")[:168]
    if not p["outline"]:
        raise ValueError("LLM returned no outline")
    return p


def _all_fields(p):
    return "\n".join([p["title"], p["meta_title"], p["meta_description"],
                      p["primary_keyword"], *p["secondary_keywords"],
                      *p["outline"], *p["faqs"]])


def _apply_year_rule(topic, p):
    years = _topic_years(topic)
    for key in ("title", "meta_title", "meta_description", "primary_keyword"):
        p[key] = _strip_years(p[key], years).strip()
    for key in ("secondary_keywords", "outline", "faqs"):
        p[key] = [_strip_years(v, years).strip() for v in p[key]]
    if years and not any(y in p["title"] for y in years):
        p["title"] = f'{p["title"]} in {years[0]}'
        if len(p["meta_title"]) <= 60 and years[0] not in p["meta_title"]:
            p["meta_title"] = f'{p["meta_title"]} {years[0]}'
    return p


def plan(topic, data):
    topic = _uae_text(topic)
    p = error = None
    for _ in range(TRIES):
        try:
            p = _plan_once(topic, data)
        except Exception as e:          # bad JSON or no outline: ask again
            error = e
            continue
        if not BANNED.search(_all_fields(p)) and not PRICE.search(_all_fields(p)):
            break
    if p is None:
        raise error
    for key in ("title", "meta_title", "meta_description", "primary_keyword"):
        p[key] = _uae_text(p[key])
    for key in ("secondary_keywords", "outline", "faqs"):
        p[key] = [_uae_text(v) for v in p[key]]
    for key in ("secondary_keywords", "outline", "faqs"):   # drop price items
        p[key] = [v for v in p[key] if not PRICE.search(v)] or p[key]
    return _apply_year_rule(topic, p)


# ---------- writing ----------
def _part(base, headings, words, intro=False, ending=None):
    """One LLM call that writes several consecutive sections of the article."""
    steps = []
    if intro:
        steps.append(f"A {INTRO_WORDS}-word introduction (2 <p> paragraphs, no heading) "
                     "that uses the primary keyword in its first sentence.")
    for h in headings:
        steps.append(f"<h2>{h}</h2> followed by {words} words "
                     f"(hard maximum {words + 15}).")
    if ending:
        steps += ending
    numbered = "\n".join(f"{i}. {s}" for i, s in enumerate(steps, 1))
    prompt = (base + "Write ONLY these parts of the article, in this order, "
                     "using each <h2> heading exactly as given:\n" + numbered)
    for _ in range(TRIES):
        text = chat(prompt, max_tokens=2200)
        if BANNED.search(text):
            prompt += ("\nYour last draft referred to a market outside the UAE. "
                       "Write about UAE buyers, places and laws only.")
        elif PRICE.search(text):
            prompt += ("\nYour last draft mentioned prices or money. "
                       "Remove all prices, costs, fees and amounts.")
        else:
            return text
    return text          # write() rewrites or removes whatever is left

def _strip_prices(html):
    return _strip(html, PRICE)


def _strip(html, pattern):
    """Remove sentences, list items or FAQs that match, instead of failing."""
    soup = BeautifulSoup(html, "html.parser")
    for el in soup.find_all(["h2", "h3", "p", "li", "tr", "blockquote"]):
        if el.decomposed:               # already removed with its parent
            continue
        text = el.get_text(" ", strip=True)
        if not pattern.search(text):
            continue
        if el.name in ("h2", "h3"):
            if el.name == "h3":         # an FAQ question: remove its answer too
                nxt = el.find_next_sibling()
                if nxt is not None and nxt.name == "p":
                    nxt.decompose()
            el.decompose()
            continue
        if el.name == "tr":
            el.decompose()
            continue
        kept = [s for s in re.split(r"(?<=[.!?])\s+", text) if not pattern.search(s)]
        if kept:
            el.string = " ".join(kept)
        else:
            el.decompose()
    for node in soup.find_all(string=pattern):    # anything left outside those tags
        kept = [s for s in re.split(r"(?<=[.!?])\s+", str(node)) if not pattern.search(s)]
        node.replace_with(" ".join(kept))
    return str(soup)

def write(topic, p):
    topic = _uae_text(topic)
    kws = ", ".join(p["secondary_keywords"])
    base = (f'Article title: {p["title"]}\nPrimary keyword: {p["primary_keyword"]}\n'
            f'Secondary keywords: {kws}\n{RULES}{_year_rule(topic)} You may use <h2> for the given '
            f'headings.\n')

    # words left for the body sections after intro, conclusion and FAQs
    faq_total = len(p["faqs"]) * FAQ_WORDS
    body_budget = PROMPT_TARGET - INTRO_WORDS - CONCLUSION_WORDS - faq_total
    per_section = max(70, body_budget // max(1, len(p["outline"])))

    half = (len(p["outline"]) + 1) // 2
    faq_steps = "".join(f" <h3>{q}</h3> with a {FAQ_WORDS}-word <p> answer;"
                        for q in p["faqs"])
    ending = [f"<h2>Conclusion</h2> followed by a {CONCLUSION_WORDS}-word conclusion "
              "that mentions the primary keyword once."]
    if p["faqs"]:
        ending.append("<h2>Frequently Asked Questions</h2> then, for each question:"
                      + faq_steps)

    # two independent halves, written at the same time
    with ThreadPoolExecutor(max_workers=2) as pool:
        first = pool.submit(_part, base, p["outline"][:half], per_section, intro=True)
        second = pool.submit(_part, base, p["outline"][half:], per_section, ending=ending)
        parts = [first.result(), second.result()]

    years = _topic_years(topic)
    html = _localise(_clean("\n".join(parts)))
    # prices and other years are removed, then the length is topped up again
    html = _strip_years_html(_strip_prices(html), years)
    html = _enforce_word_range(html)
    html = _strip_years_html(_strip_prices(html), years)
    html = _strip(html, BANNED)         # final safety net
    html = _only_known_links(html)
    meta = {"meta_title": p["meta_title"], "meta_description": p["meta_description"]}
    return html, meta