"""Checks that extracted items are backed by the client's own words."""

import re
from dataclasses import dataclass

_QUOTE_MARKS = str.maketrans({"\u2018": "'", "\u2019": "'", "\u201c": '"', "\u201d": '"', "\u2013": "-", "\u2014": "-"})


def find_exact_source(source_text: str, message: str) -> str | None:
    """Returns the matching part of the message, copied from the message itself, or None.

    Differences in letter case, spacing and quote marks are forgiven when searching,
    but the returned text is always an exact slice of the message.
    """
    source = source_text.strip()
    if not source:
        return None
    if source in message:
        return source

    words = source.translate(_QUOTE_MARKS).split()
    pattern = r"\s+".join(re.escape(word) for word in words)
    # Every replacement is one character for one character, so positions still line up.
    match = re.search(pattern, message.translate(_QUOTE_MARKS), re.IGNORECASE)
    return message[match.start() : match.end()] if match else None


@dataclass(frozen=True)
class Assumption:
    """A detail AI models often add. It is allowed only if the client used one of the words."""

    label: str
    pattern: re.Pattern[str]
    also_allowed_by: re.Pattern[str] | None = None

    def is_mentioned_in(self, message: str) -> bool:
        return bool(
            self.pattern.search(message) or (self.also_allowed_by and self.also_allowed_by.search(message))
        )


def _words(*options: str) -> re.Pattern[str]:
    return re.compile(r"\b(?:" + "|".join(options) + r")", re.IGNORECASE)


ASSUMED_FEATURES = (
    Assumption("payment", _words("pay", "paid", "checkout", "check out", "upi", "stripe", "razorpay", r"cards?\b", "cash")),
    Assumption("WhatsApp", _words("whats ?app")),
    Assumption(
        "user accounts",
        _words("log ?-?in", "sign ?-?in", "sign ?-?up", r"accounts?\b", "regist", "authenticat", "password", "member"),
    ),
    Assumption(
        "an admin area",
        _words("admin", "dashboard", r"cms\b", "back ?-?office", "control panel"),
        also_allowed_by=_words("manage"),
    ),
)

_CURRENCIES = (
    re.compile(r"\u20b9|\binr\b|\brs\b|rupee", re.IGNORECASE),
    re.compile(r"\$|\busd\b|dollar", re.IGNORECASE),
    re.compile(r"\u20ac|\beur\b|\beuros?\b", re.IGNORECASE),
    re.compile(r"\u00a3|\bgbp\b|pounds? sterling|\bpounds?\b", re.IGNORECASE),
)

_NUMBER = re.compile(r"\d+")


def find_assumed_feature(requirement: str, message: str) -> str | None:
    """Names a feature that the requirement mentions but the client never did."""
    for assumption in ASSUMED_FEATURES:
        if assumption.pattern.search(requirement) and not assumption.is_mentioned_in(message):
            return assumption.label
    return None


def adds_number_or_currency(requirement: str, message: str) -> bool:
    """True if the wording has a figure or currency that the client did not write."""
    if set(_NUMBER.findall(requirement)) - set(_NUMBER.findall(message)):
        return True
    return any(currency.search(requirement) and not currency.search(message) for currency in _CURRENCIES)
