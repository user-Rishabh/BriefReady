"""Puts questions in order of how much their answer could change the project."""

from app.schemas.brief import ReviewedItem
from app.schemas.classification import CoverageArea
from app.schemas.communication import Priority, PrioritisedQuestion
from app.schemas.requirements import Category

_REASONS: dict[str, tuple[Priority, str]] = {
    str(topic): (priority, reason)
    for priority, reason, topics in (
        (
            "high",
            "The answer changes what has to be built, and so the cost and time.",
            (
                Category.PROJECT_TYPE,
                Category.PAYMENT_OR_ORDERING,
                Category.FEATURE,
                Category.USER_ACTION,
                Category.WORKFLOW,
                Category.INTEGRATION,
                Category.AUTHENTICATION,
                Category.MODULE,
                CoverageArea.FUNCTIONAL_BEHAVIOUR,
                CoverageArea.PAYMENT_METHOD,
                CoverageArea.DELIVERY,
            ),
        ),
        ("high", "The number of pages sets the size of the work.", (Category.PAGE, Category.SCREEN, CoverageArea.PAGES)),
        ("high", "The date decides what can be done in the time.", (Category.DEADLINE,)),
        ("high", "The budget decides how much can be included.", (Category.BUDGET,)),
        (
            "medium",
            "The answer decides who does this part of the work.",
            (
                Category.CONTENT_RESPONSIBILITY,
                Category.ASSET_RESPONSIBILITY,
                CoverageArea.USER_ROLES,
                CoverageArea.ORDER_MANAGEMENT,
                CoverageArea.MAINTENANCE,
            ),
        ),
        (
            "medium",
            "The answer decides what has to be handed over at the end.",
            (Category.DELIVERABLE, CoverageArea.DEFINITION_OF_DONE),
        ),
        (
            "medium",
            "The answer affects how it is built, but not what is built.",
            (
                Category.TECHNOLOGY_PREFERENCE,
                Category.PLATFORM_CONSTRAINT,
                Category.SECURITY,
                Category.UI_COMPONENT,
                Category.OTHER_CONSTRAINT,
            ),
        ),
    )
    for topic in topics
}
_DEFAULT: tuple[Priority, str] = ("low", "The answer improves the result, but planning can start without it.")
_ORDER: dict[Priority, int] = {"high": 0, "medium": 1, "low": 2}


def prioritise_questions(items: list[ReviewedItem]) -> list[PrioritisedQuestion]:
    """Lists each open question once, high priority first. The order within a level is kept."""
    seen: set[str] = set()
    questions: list[PrioritisedQuestion] = []

    for item in items:
        text = " ".join((item.question or "").split())
        if item.classification == "confirmed" or not text or text.casefold() in seen:
            continue
        seen.add(text.casefold())
        priority, reason = _REASONS.get(str(item.category), _DEFAULT)
        questions.append(
            PrioritisedQuestion(
                id=f"question-{item.id}",
                entry_id=item.id,
                question=text,
                options=item.options,
                priority=priority,
                priority_reason=reason,
            )
        )
    return sorted(questions, key=lambda question: _ORDER[question.priority])
