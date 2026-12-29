"""Hides emails and phone numbers before the text leaves this server."""

import re

_EMAIL = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")
_PHONE = re.compile(
    r"(?<![\w.])(?:"
    r"(?:\+?91[\s-]?|0)?[6-9]\d{4}\s?\d{5}"  # Indian mobile
    r"|\+\d{1,3}(?:[\s.-]?\(?\d{2,4}\)?){2,4}"  # International, with a plus sign
    r"|\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}"  # 3-3-4 grouping
    r")(?!\w)"
)


class ContactMask:
    """Swaps contact details for placeholders, and can put them back."""

    def __init__(self, text: str) -> None:
        self._originals: dict[str, str] = {}
        masked = _EMAIL.sub(lambda match: self._hide("email", match.group()), text)
        self.text = _PHONE.sub(lambda match: self._hide("phone", match.group()), masked)

    def _hide(self, kind: str, value: str) -> str:
        number = sum(key.startswith(f"[{kind}-") for key in self._originals) + 1
        placeholder = f"[{kind}-{number}]"
        self._originals[placeholder] = value
        return placeholder

    def hide_in(self, text: str) -> str:
        """Hides the same contact details in another text."""
        for placeholder, original in sorted(self._originals.items(), key=lambda pair: -len(pair[1])):
            text = text.replace(original, placeholder)
        return text

    def restore(self, text: str) -> str:
        for placeholder, original in self._originals.items():
            text = text.replace(placeholder, original)
        return text
