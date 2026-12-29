"""Data shapes for extracted requirements."""

from enum import StrEnum
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class Category(StrEnum):
    # Project overview
    PROJECT_TYPE = "project_type"
    PROJECT_PURPOSE = "project_purpose"
    BUSINESS_DOMAIN = "business_domain"
    TARGET_AUDIENCE = "target_audience"
    MAIN_OBJECTIVE = "main_objective"
    # Pages and components
    PAGE = "page"
    SCREEN = "screen"
    MODULE = "module"
    UI_COMPONENT = "ui_component"
    # Functional requirements
    FEATURE = "feature"
    USER_ACTION = "user_action"
    WORKFLOW = "workflow"
    INTEGRATION = "integration"
    PAYMENT_OR_ORDERING = "payment_or_ordering"
    AUTHENTICATION = "authentication"
    # Non-functional requirements
    PERFORMANCE = "performance"
    SECURITY = "security"
    DESIGN_PREFERENCE = "design_preference"
    PLATFORM_CONSTRAINT = "platform_constraint"
    ACCESSIBILITY = "accessibility"
    # Project constraints
    BUDGET = "budget"
    DEADLINE = "deadline"
    TECHNOLOGY_PREFERENCE = "technology_preference"
    CONTENT_RESPONSIBILITY = "content_responsibility"
    ASSET_RESPONSIBILITY = "asset_responsibility"
    OTHER_CONSTRAINT = "other_constraint"
    # Deliverables
    DELIVERABLE = "deliverable"


Section = Literal[
    "project_overview",
    "pages_and_components",
    "functional_requirements",
    "non_functional_requirements",
    "project_constraints",
    "deliverables",
]

SECTION_CATEGORIES: dict[Section, tuple[Category, ...]] = {
    "project_overview": (
        Category.PROJECT_TYPE,
        Category.PROJECT_PURPOSE,
        Category.BUSINESS_DOMAIN,
        Category.TARGET_AUDIENCE,
        Category.MAIN_OBJECTIVE,
    ),
    "pages_and_components": (Category.PAGE, Category.SCREEN, Category.MODULE, Category.UI_COMPONENT),
    "functional_requirements": (
        Category.FEATURE,
        Category.USER_ACTION,
        Category.WORKFLOW,
        Category.INTEGRATION,
        Category.PAYMENT_OR_ORDERING,
        Category.AUTHENTICATION,
    ),
    "non_functional_requirements": (
        Category.PERFORMANCE,
        Category.SECURITY,
        Category.DESIGN_PREFERENCE,
        Category.PLATFORM_CONSTRAINT,
        Category.ACCESSIBILITY,
    ),
    "project_constraints": (
        Category.BUDGET,
        Category.DEADLINE,
        Category.TECHNOLOGY_PREFERENCE,
        Category.CONTENT_RESPONSIBILITY,
        Category.ASSET_RESPONSIBILITY,
        Category.OTHER_CONSTRAINT,
    ),
    "deliverables": (Category.DELIVERABLE,),
}

SECTION_BY_CATEGORY: dict[Category, Section] = {
    category: section for section, categories in SECTION_CATEGORIES.items() for category in categories
}

ExtractionType = Literal["explicit", "interpreted"]


class DraftItem(BaseModel):
    """One item as the AI returns it, before its evidence has been checked."""

    requirement: str = Field(min_length=1, max_length=300, description="Short statement of what the client said.")
    category: Category
    source_text: str = Field(
        min_length=1, description="Words copied character for character from the client's message."
    )
    extraction_type: ExtractionType = Field(
        description="explicit if the client said it directly, interpreted if you had to read meaning into it."
    )
    notes: str | None = Field(default=None, max_length=300, description="Optional short remark, or null.")


class ExtractedItem(BaseModel):
    """One item whose source_text is an exact part of the client's message."""

    model_config = ConfigDict(use_enum_values=True)

    id: str
    requirement: str
    category: Category
    source_text: str
    extraction_type: ExtractionType
    notes: str | None = None


WarningCode = Literal["evidence_not_found", "unsupported_detail", "invalid_item", "nothing_found"]


class ExtractionWarning(BaseModel):
    code: WarningCode
    message: str


class ExtractionResponse(BaseModel):
    project_overview: list[ExtractedItem] = []
    pages_and_components: list[ExtractedItem] = []
    functional_requirements: list[ExtractedItem] = []
    non_functional_requirements: list[ExtractedItem] = []
    project_constraints: list[ExtractedItem] = []
    deliverables: list[ExtractedItem] = []
    extraction_warnings: list[ExtractionWarning] = []


def ai_output_schema() -> dict:
    """JSON schema sent to the AI. Kept flat, because the section follows from the category."""
    return {
        "type": "object",
        "properties": {
            "items": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "requirement": {
                            "type": "string",
                            "description": DraftItem.model_fields["requirement"].description,
                        },
                        "category": {"type": "string", "enum": [category.value for category in Category]},
                        "source_text": {
                            "type": "string",
                            "description": DraftItem.model_fields["source_text"].description,
                        },
                        "extraction_type": {
                            "type": "string",
                            "enum": ["explicit", "interpreted"],
                            "description": DraftItem.model_fields["extraction_type"].description,
                        },
                        "notes": {
                            "type": ["string", "null"],
                            "description": DraftItem.model_fields["notes"].description,
                        },
                    },
                    "required": ["requirement", "category", "source_text", "extraction_type"],
                },
            }
        },
        "required": ["items"],
    }
