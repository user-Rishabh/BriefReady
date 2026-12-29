"""Prepares the questions that the user can put to the client."""

import re

from app.schemas.classification import ClarificationQuestion, ClassifiedItem, CoverageArea
from app.schemas.requirements import Category

MAX_OPTIONS = 5
MAX_QUESTION_LENGTH = 220

Topic = Category | CoverageArea

# Used when the AI gives no usable question.
_STANDARD_QUESTIONS: dict[Topic, str] = {
    Category.PROJECT_TYPE: "What would you like us to build?",
    Category.DEADLINE: "What date would you like the project to be finished by?",
    Category.BUDGET: "What is your budget, in which currency, and what should it cover?",
    Category.DESIGN_PREFERENCE: "Could you share one or two examples whose style you like?",
    Category.PAYMENT_OR_ORDERING: "How would you like customers to do this?",
    Category.AUTHENTICATION: "Should visitors need to sign in, and if so, for what?",
    Category.PERFORMANCE: "How would you like us to check that this is good enough?",
    Category.CONTENT_RESPONSIBILITY: "Who will provide the text?",
    Category.ASSET_RESPONSIBILITY: "Who will provide the photos, logo and other files?",
    CoverageArea.PAGES: "Which pages would you like?",
    CoverageArea.FUNCTIONAL_BEHAVIOUR: "What should visitors be able to do?",
    CoverageArea.DESIGN: "Could you share one or two examples whose style you like?",
    CoverageArea.PAYMENT_METHOD: "How would you like customers to pay?",
    CoverageArea.USER_ROLES: "Who will use this, and what should each person be able to do?",
    CoverageArea.ORDER_MANAGEMENT: "Who will receive and handle the orders or bookings?",
    CoverageArea.DELIVERY: "How should customers receive their orders?",
    CoverageArea.MAINTENANCE: "Who will look after it once it is finished?",
    CoverageArea.DEFINITION_OF_DONE: "What needs to be ready for you to call the project finished?",
}

# Words that a client without a technical background may not know.
_JARGON = re.compile(
    r"\b(?:authenticat\w*|API|CMS|backend|front-?end|database|UI|UX|SSL|DNS|deploy\w*|payment gateway|tech(?:nology)? stack|"
    r"framework|responsive|scalab\w*|user roles?|wireframes?|SLA|integrations?)\b",
    re.IGNORECASE,
)
_OPEN_OPTION = re.compile(r"\b(?:other|another|else|not sure)\b", re.IGNORECASE)

# Decisions that change the most work come first.
_PRIORITY: tuple[Topic, ...] = (
    Category.PROJECT_TYPE,
    Category.PAYMENT_OR_ORDERING,
    Category.FEATURE,
    Category.USER_ACTION,
    Category.WORKFLOW,
    Category.AUTHENTICATION,
    Category.INTEGRATION,
    CoverageArea.FUNCTIONAL_BEHAVIOUR,
    Category.PAGE,
    CoverageArea.PAGES,
    Category.DEADLINE,
    Category.BUDGET,
    CoverageArea.PAYMENT_METHOD,
    CoverageArea.CONTENT_RESPONSIBILITY,
    CoverageArea.USER_ROLES,
    CoverageArea.ORDER_MANAGEMENT,
    CoverageArea.DEFINITION_OF_DONE,
)


def prepare_question(topic: Topic, title: str, question: str | None, options: list[str]) -> tuple[str, list[str]]:
    """Returns one plain question with its options, falling back to a standard question."""
    cleaned = " ".join((question or "").split())
    usable = (
        cleaned.endswith("?")
        and cleaned.count("?") == 1
        and len(cleaned) <= MAX_QUESTION_LENGTH
        and not _JARGON.search(cleaned)
    )
    if not usable:
        return _STANDARD_QUESTIONS.get(topic, f"Could you tell us more about this: {title}?"), []
    return cleaned, _clean_options(options)


def _clean_options(options: list[str]) -> list[str]:
    unique: dict[str, str] = {}
    for option in options:
        text = " ".join(option.split()).rstrip(".")
        if text and len(text) <= 100:
            unique.setdefault(text.casefold(), text)

    result = list(unique.values())
    if len(result) < 2:
        return []

    open_ended = [option for option in result if _OPEN_OPTION.search(option)]
    fixed = [option for option in result if option not in open_ended]
    return [*fixed[: MAX_OPTIONS - 1], open_ended[0] if open_ended else "Something else"]


def list_questions(items: list[ClassifiedItem]) -> list[ClarificationQuestion]:
    """Lists each question once, most important first."""
    order: dict[str, int] = {}
    for position, topic in enumerate(_PRIORITY):
        order.setdefault(str(topic), position)

    seen: set[str] = set()
    questions = []
    for item in sorted(items, key=lambda item: order.get(str(item.category), len(_PRIORITY))):
        if item.question and item.question.casefold() not in seen:
            seen.add(item.question.casefold())
            questions.append(ClarificationQuestion(item_id=item.id, question=item.question, options=item.options))
    return questions
