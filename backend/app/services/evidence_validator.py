"""Fixed rules that decide whether the AI's classification may stand.

The AI judges meaning. These rules only take certainty away: they can stop a point from being
Confirmed or remove a Missing suggestion, but they never confirm anything themselves.
"""

import re
from collections.abc import Iterable

from app.schemas.classification import CoverageArea, DraftMissing
from app.schemas.requirements import Category, ExtractedItem


def _any(*patterns: str) -> re.Pattern[str]:
    return re.compile("|".join(patterns), re.IGNORECASE)


_MONTHS = r"jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?"
_DAYS = r"(?:mon|tues|wednes|thurs|fri|satur|sun)day"
_NUMBER_WORDS = r"one|two|three|four|five|six|seven|eight|nine|ten|twelve"

_UNCERTAIN = _any(r"\bmaybe\b", r"\bperhaps\b", r"\bpossibly\b", r"\bif possible\b", r"\bmight\b", r"\bnot sure\b", r"\bprobably\b", r"\bor something\b", r"\bshayad\b")
_DATE = _any(r"\d", rf"\b(?:{_MONTHS})\b", rf"\b{_DAYS}\b", r"\btomorrow\b", rf"\b(?:{_NUMBER_WORDS})\s+(?:days?|weeks?|months?)\b")
_AMOUNT = re.compile(r"\d")
_CURRENCY = _any(r"[\u20b9$\u20ac\u00a3]", r"\brs\b", r"\binr\b", r"\brupees?\b", r"\busd\b", r"\bdollars?\b", r"\beur\b", r"\beuros?\b", r"\bgbp\b", r"\bpounds?\b", r"\baed\b", r"\bdirhams?\b")
_SUBJECTIVE = _any(
    r"\b(?:modern|simple|nice|clean|premium|professional|classy|classic|beautiful|attractive|elegant|minimal\w*|stylish|cool|fancy|"
    r"sleek|fresh|unique|trendy|luxur\w*|good|great|best|boring|catchy|user[ -]?friendly|fast|quick\w*|smooth|secure|easy|achha|acchi|sundar)\b"
)
_CONCRETE_DESIGN = _any(
    r"\d", r"\b(?:red|blue|green|yellow|orange|purple|pink|black|white|brown|gr[ae]y|gold|silver|beige|navy|teal|maroon)\b",
    r"https?://", r"\.(?:com|in|org|net)\b", r"\bfont\b", r"\bfigma\b",
)
_ORDERING = _any(r"\border", r"\bbook", r"\bbuy", r"\bpurchas", r"\breserv", r"\bpay")
_ORDER_METHOD = _any(
    r"\bforms?\b", r"whats ?app", r"\bphone\b", r"\bcall", r"\be-?mail", r"\bonline\b", r"\bcards?\b", r"\bupi\b", r"\bcash\b",
    r"\bcheckout\b", r"\bcarts?\b", r"\brazorpay\b", r"\bstripe\b", r"\bpaypal\b", r"\bbank transfer\b", r"\bcalendar\b",
)
_NEGATION = _any(r"\bno\b", r"\bnot\b", r"\bwithout\b", r"\bnever\b", r"n['\u2019]t\b")

_SINGLE_ANSWER = (Category.DEADLINE, Category.BUDGET)


def has_exact_evidence(point: ExtractedItem, message: str) -> bool:
    return bool(point.source_text.strip()) and point.source_text in message


def find_conflicts(points: Iterable[ExtractedItem]) -> dict[str, str]:
    """Finds points that compete with another point. Returns point id -> reason."""
    points = list(points)
    conflicts: dict[str, str] = {}

    for category in _SINGLE_ANSWER:
        same = [point for point in points if point.category == category]
        if len({point.source_text.casefold() for point in same}) > 1:
            for point in same:
                conflicts[point.id] = f"The client gives more than one {category.value}, and they may not agree."

    logins = [point for point in points if point.category == Category.AUTHENTICATION]
    refused = [bool(_NEGATION.search(point.source_text)) for point in logins]
    if any(refused) and not all(refused):
        for point in logins:
            conflicts[point.id] = "The client says both that login is needed and that it is not."

    return conflicts


def find_confirmation_problem(point: ExtractedItem) -> str | None:
    """Explains why a point cannot be Confirmed, or returns None if no rule objects."""
    source = point.source_text

    if point.extraction_type == "interpreted":
        return "This point was read into the client's words. The client did not say it directly."
    if _UNCERTAIN.search(source):
        return "The client sounds unsure about this."
    if point.category == Category.DEADLINE and not _DATE.search(source):
        return "The client gives no actual date."
    if point.category == Category.BUDGET:
        if not _AMOUNT.search(source):
            return "The client gives no amount."
        if not _CURRENCY.search(source):
            return "The currency is not stated."
    if point.category in (Category.DESIGN_PREFERENCE, Category.PERFORMANCE, Category.SECURITY):
        if _SUBJECTIVE.search(source) and not _CONCRETE_DESIGN.search(source):
            return "This wording can mean different things to different people."
    if point.category == Category.PAYMENT_OR_ORDERING:
        if _ORDERING.search(source) and not _ORDER_METHOD.search(source) and not _NEGATION.search(source):
            return "The client does not say how this should work."
    return None


# Missing suggestions

_COVERED_BY: dict[CoverageArea, tuple[Category, ...]] = {
    CoverageArea.DEADLINE: (Category.DEADLINE,),
    CoverageArea.BUDGET: (Category.BUDGET,),
    CoverageArea.PAGES: (Category.PAGE, Category.SCREEN),
    CoverageArea.DESIGN: (Category.DESIGN_PREFERENCE,),
    CoverageArea.CONTENT_RESPONSIBILITY: (Category.CONTENT_RESPONSIBILITY,),
}

# Signs that the client did mention an area, even if the extraction overlooked it.
_MENTIONED: dict[CoverageArea, re.Pattern[str]] = {
    CoverageArea.DEADLINE: _any(
        r"\basap\b", r"\bdeadline\b", r"\burgent", r"\bquickly\b", r"\btomorrow\b",
        rf"\b(?:by|before|within|in)\s+(?:the\s+)?(?:end of\s+|next\s+|this\s+)?(?:\d+|{_MONTHS}|{_DAYS}|week|month|{_NUMBER_WORDS})\b",
    ),
    CoverageArea.BUDGET: _any(r"\bbudget\b", r"[\u20b9$\u20ac\u00a3]\s?\d", r"\brs\.?\s?\d", r"\b\d+\s?(?:k|lakhs?|inr|usd|rupees?|dollars?)\b"),
    CoverageArea.CONTENT_RESPONSIBILITY: _any(
        r"\b(?:write|writing|provide|send|supply|give)\b[^.!?]{0,40}\b(?:text|content|copy|words)\b",
        r"\b(?:text|content|copy)\b[^.!?]{0,30}\b(?:ready|provided|from us|from me)\b",
    ),
    CoverageArea.PAYMENT_METHOD: _any(r"\bpay", r"\bcards?\b", r"\bupi\b", r"\bcheckout\b", r"\bcash\b"),
}

# Areas that apply only to some projects, with the words that show they do.
_RELEVANT_WHEN: dict[CoverageArea, re.Pattern[str]] = {
    CoverageArea.PAYMENT_METHOD: _any(r"\bsell", r"\bshop\b", r"\bstore\b", r"e-?commerce", r"\bbuy", r"\bpurchas", r"\btickets?\b", r"\bsubscri", r"\bdonat"),
    CoverageArea.USER_ROLES: _any(r"\blog ?-?in", r"\bsign ?-?(?:in|up)", r"\baccounts?\b", r"\bmembers?\b", r"\busers?\b", r"\badmin", r"\bstaff\b", r"\bteam\b", r"\bvendors?\b", r"\bsellers?\b"),
    CoverageArea.ORDER_MANAGEMENT: _any(r"\border", r"\bbook", r"\bappointment", r"\breserv", r"\bsell", r"\bshop\b", r"\bstore\b", r"\benquir", r"\binquir"),
    CoverageArea.DELIVERY: _any(r"\border", r"\bdeliver", r"\bship", r"\bsell", r"\bstore\b", r"\bshop\b"),
}


def find_missing_problem(draft: DraftMissing, points: Iterable[ExtractedItem], message: str) -> str | None:
    """Explains why a Missing suggestion is wrong, or returns None if no rule objects."""
    covered_by = _COVERED_BY.get(draft.area, ())
    if any(point.category in covered_by for point in points):
        return "the client already mentioned it"

    mentioned = _MENTIONED.get(draft.area)
    if mentioned and mentioned.search(message):
        return "the message seems to mention it. Please check"

    relevant = _RELEVANT_WHEN.get(draft.area)
    if relevant and not relevant.search(message):
        return "nothing in the message shows that this project needs it"
    return None
