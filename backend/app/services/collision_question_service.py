"""Suggests one plain question for each decision."""

from app.schemas.interpretation import Aspect
from app.schemas.requirements import Category
from app.services.clarification_service import prepare_question

# The standard questions are shared with the clarification step.
_TOPICS: dict[Aspect, Category] = {
    Aspect.PROJECT_TYPE: Category.PROJECT_TYPE,
    Aspect.BUDGET: Category.BUDGET,
    Aspect.DEADLINE: Category.DEADLINE,
    Aspect.DESIGN: Category.DESIGN_PREFERENCE,
}


def suggest_question(category: Aspect, title: str, question: str | None) -> str:
    # The options are left out, because they could push the client towards one interpretation.
    return prepare_question(_TOPICS.get(category, Category.FEATURE), title, question, [])[0]
