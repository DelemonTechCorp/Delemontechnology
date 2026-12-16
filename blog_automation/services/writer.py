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
    for _ in range(2):
        n = _count_words(html)
        if MIN_WORDS <= n <= MAX_WORDS:
            return html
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
        html = chat(f"{task} Keep the FAQ section and valid HTML. Do not add "
                    f"statistics or dates you are unsure of. Return HTML only.\n\n{html}",
                    max_tokens=3000)
        html = _clean(html)

    if _count_words(html) > MAX_WORDS:
        html = _trim_to_limit(html)

    n = _count_words(html)
    if not MIN_WORDS <= n <= MAX_WORDS:
        raise ValueError(f"Article has {n} words; it must be "
                         f"{MIN_WORDS}-{MAX_WORDS}.")
    return html


def _only_known_links(html):
    """Keep links only to the pages listed in BLOG_SERVICE_LINKS."""
    allowed = {u.rstrip("/") for u in LINKS.values()}
    soup = BeautifulSoup(html, "html.parser")
    for a in soup.find_all("a"):
        if (a.get("href") or "").rstrip("/") not in allowed:
            a.unwrap()          # keep the text, drop the link
    return str(soup)


def _check(text, where):
    m = BANNED.search(text)
    if m:
        raise ValueError(f"India-specific content in {where}: '{m.group(0)}'")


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


def plan(topic, data):
    _check(topic, "the topic title (edit it in Topics)")
    for _ in range(TRIES):
        p = _plan_once(topic, data)
        if not BANNED.search(_all_fields(p)) and not PRICE.search(_all_fields(p)):
            return p
    _check(_all_fields(p), "the article plan")
    return p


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
    _check(text, "the article body")
    return text

def _strip_prices(html):
    """Remove sentences, list items or FAQs that mention prices, instead of failing."""
    soup = BeautifulSoup(html, "html.parser")
    for el in soup.find_all(["h2", "h3", "p", "li"]):
        if el.parent is None:           # already removed with its parent
            continue
        text = el.get_text(" ", strip=True)
        if not PRICE.search(text):
            continue
        if el.name in ("h2", "h3"):
            if el.name == "h3":         # an FAQ question: remove its answer too
                nxt = el.find_next_sibling()
                if nxt is not None and nxt.name == "p":
                    nxt.decompose()
            el.decompose()
            continue
        kept = [s for s in re.split(r"(?<=[.!?])\s+", text) if not PRICE.search(s)]
        if kept:
            el.string = " ".join(kept)
        else:
            el.decompose()
    return str(soup)

def write(topic, p):
    kws = ", ".join(p["secondary_keywords"])
    base = (f'Article title: {p["title"]}\nPrimary keyword: {p["primary_keyword"]}\n'
            f'Secondary keywords: {kws}\n{RULES} You may use <h2> for the given '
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

    html = _clean("\n".join(parts))
    html = _strip_prices(html)
    html = _enforce_word_range(html)
    html = _strip_prices(html)          # the rewrite step may add prices back
    html = _only_known_links(html)

    m = PRICE.search(html)
    if m:
        raise ValueError(f"Pricing found in the article: '{m.group(0)}'")

    _check(html, "the article body")    # final safety net
    _check(_all_fields(p), "the title, meta or keywords")
    meta = {"meta_title": p["meta_title"], "meta_description": p["meta_description"]}
    return html, meta