"""Arranges reviewed points into a brief.

No AI is used here. Every line of the brief is a point that the user has already seen in the
review, so nothing new can appear in it.
"""

import re

from app.schemas.brief import BriefEntry, BriefRequest, BriefResponse, BriefSection, ReviewedItem
from app.schemas.classification import NOT_MENTIONED, CoverageArea
from app.schemas.communication import ClientMessages, MessageQuestion
from app.schemas.requirements import SECTION_CATEGORIES, Category
from app.services.clarification_prioritisation_service import prioritise_questions
from app.services.client_message_service import write_standard_message
from app.services.deliverables_service import DELIVERABLE_CATEGORIES, list_deliverables, list_waiting

_OVERVIEW = {str(category) for category in SECTION_CATEGORIES["project_overview"]}
_CONSTRAINTS = {
    str(category)
    for category in (
        Category.BUDGET,
        Category.DEADLINE,
        Category.DESIGN_PREFERENCE,
        Category.TECHNOLOGY_PREFERENCE,
        Category.OTHER_CONSTRAINT,
        CoverageArea.DESIGN,
    )
}
_RESPONSIBILITIES = {
    str(topic)
    for topic in (
        Category.CONTENT_RESPONSIBILITY,
        Category.ASSET_RESPONSIBILITY,
        CoverageArea.ORDER_MANAGEMENT,
        CoverageArea.MAINTENANCE,
    )
}

_WORK = r"(?:will|'ll|\u2019ll|shall|can|must|should|need to|have to|write|provide|send|supply|give|make|take|handle|manage|maintain|look after|have)"
_CLIENT_DOES_IT = re.compile(
    rf"\b(?:i|we)\s*{_WORK}\b|\b(?:my|our)\s+\w+\s+{_WORK}\b|\b(?:the\s+)?client(?:'s\s+\w+)?\s+(?:\w+\s+)?{_WORK}s?\b|\b(?:from|by) (?:me|us)\b",
    re.IGNORECASE,
)
_DEVELOPER_DOES_IT = re.compile(
    rf"\byou\s*{_WORK}\b|\b(?:by|from) you\b|\b(?:the\s+)?(?:developer|freelancer|agency)\s+(?:\w+\s+)?{_WORK}s?\b",
    re.IGNORECASE,
)
_REFUSAL = re.compile(r"^\W*(?:no|not|without|never|don['\u2019]?t|do not)\b", re.IGNORECASE)


def build_brief(body: BriefRequest) -> BriefResponse:
    entries: list[BriefEntry] = []
    items = [_settle(item) for item in body.items]
    for item in items:
        entries.extend(_make_entries(item))

    questions = prioritise_questions(items)
    understood = [entry.text for entry in entries if entry.status == "confirmed" and entry.section != "overview"]
    message_questions = [MessageQuestion(question=entry.question, options=entry.options) for entry in questions]

    return BriefResponse(
        title=body.project_name.strip() or _default_title(entries),
        entries=entries,
        deliverables=list_deliverables(entries),
        waiting_deliverables=list_waiting(entries),
        questions=questions,
        messages=ClientMessages(
            concise=write_standard_message(understood, message_questions, "concise"),
            detailed=write_standard_message(understood, message_questions, "detailed"),
        ),
    )


def _settle(item: ReviewedItem) -> ReviewedItem:
    """Keeps a gap open if the user confirmed it without writing what was agreed."""
    if item.classification == "confirmed" and item.source_text is None and item.description == NOT_MENTIONED:
        return item.model_copy(
            update={
                "classification": "missing",
                "reason": "You marked this as confirmed, but its description does not say what was agreed.",
            }
        )
    return item


def _make_entries(item: ReviewedItem) -> list[BriefEntry]:
    """Confirmed points get one entry. Open points are always listed as unresolved, and may also
    be shown beside related information, such as an unclear budget among the constraints."""
    category = str(item.category)

    def entry(section: BriefSection, suffix: str = "", **details) -> BriefEntry:
        return BriefEntry(
            id=f"{item.id}{suffix}",
            section=section,
            category=category,
            text=item.title if item.description == NOT_MENTIONED else item.description,
            source_text=item.source_text,
            ai_classification=item.ai_classification,
            **details,
        )

    if item.classification == "confirmed":
        by_user = item.edited_by_user and (item.source_text is None or item.ai_classification != "confirmed")
        return [entry(_confirmed_section(item, category), status="confirmed", confirmed_by_user=by_user)]

    status = "to_be_confirmed" if item.classification == "unclear" else "not_specified"
    details = {"status": status, "confirmed_by_user": False}
    entries = [entry("unresolved", reason=item.reason, question=item.question, **details)]
    if category in _RESPONSIBILITIES:
        entries.append(entry("undecided_responsibilities", "-responsibility", **details))
    elif category in _CONSTRAINTS:
        entries.append(entry("constraints", "-constraint", **details))
    elif category in _OVERVIEW:
        entries.append(entry("overview", "-overview", **details))
    return entries


def _confirmed_section(item: ReviewedItem, category: str) -> BriefSection:
    if category in _OVERVIEW:
        return "overview"
    if category in _RESPONSIBILITIES:
        return _responsible_party(item)
    if category in _CONSTRAINTS:
        return "constraints"
    if category in DELIVERABLE_CATEGORIES and _REFUSAL.search(item.source_text or item.description):
        return "exclusions"
    return "scope"


def _responsible_party(item: ReviewedItem) -> BriefSection:
    """Names a side only when the wording does. The user's own wording counts before the quote."""
    texts = [item.description, item.source_text] if item.edited_by_user else [item.source_text, item.description]
    for text in filter(None, texts):
        client = bool(_CLIENT_DOES_IT.search(text))
        developer = bool(_DEVELOPER_DOES_IT.search(text))
        if client != developer:
            return "client_responsibilities" if client else "developer_responsibilities"
        if client and developer:
            break
    return "undecided_responsibilities"


def _default_title(entries: list[BriefEntry]) -> str:
    for entry in entries:
        if entry.category == Category.PROJECT_TYPE and entry.section == "overview":
            return entry.text[:80]
    return "Untitled project"
