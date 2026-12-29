"""Data shapes for the Confirmed / Unclear / Missing review."""

from enum import StrEnum
from typing import Literal, Self

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.schemas.request import ExtractionRequest
from app.schemas.requirements import SECTION_CATEGORIES, Category, ExtractedItem, ExtractionResponse

MAX_POINTS = 120
MAX_MISSING = 6

# The description of every missing item, until the user writes a better one.
NOT_MENTIONED = "The client has not mentioned this."

Classification = Literal["confirmed", "unclear", "missing"]
Confidence = Literal["high", "medium", "low"]


class CoverageArea(StrEnum):
    """Parts of a project that are worth checking even when the client did not mention them."""

    DEADLINE = "deadline"
    BUDGET = "budget"
    PAGES = "pages"
    FUNCTIONAL_BEHAVIOUR = "functional_behaviour"
    DESIGN = "design"
    CONTENT_RESPONSIBILITY = "content_responsibility"
    ASSET_RESPONSIBILITY = "asset_responsibility"
    PAYMENT_METHOD = "payment_method"
    USER_ROLES = "user_roles"
    ORDER_MANAGEMENT = "order_management"
    DELIVERY = "delivery"
    MAINTENANCE = "maintenance"
    DEFINITION_OF_DONE = "definition_of_done"
    OTHER = "other"


class ClassificationRequest(ExtractionRequest):
    """The original message, and the points that /extract returned for it."""

    extraction: ExtractionResponse

    @model_validator(mode="after")
    def check_points(self) -> Self:
        points = self.points()
        if len(points) > MAX_POINTS:
            raise ValueError(f"There are too many points to classify. The limit is {MAX_POINTS}.")
        if len({point.id for point in points}) != len(points):
            raise ValueError("Each extracted point needs its own id.")
        return self

    def points(self) -> list[ExtractedItem]:
        return list_points(self.extraction)


def list_points(extraction: ExtractionResponse) -> list[ExtractedItem]:
    return [point for section in SECTION_CATEGORIES for point in getattr(extraction, section)]


class DraftPoint(BaseModel):
    """The AI's opinion on one extracted point, before the rules have checked it."""

    id: str
    classification: Literal["confirmed", "unclear"]
    title: str = Field(min_length=1, max_length=120)
    reason: str = Field(min_length=1, max_length=500)
    confidence: Confidence
    question: str | None = Field(default=None, max_length=400)
    options: list[str] = []


class DraftMissing(BaseModel):
    """A gap suggested by the AI, before the rules have checked it."""

    area: CoverageArea
    title: str = Field(min_length=1, max_length=120)
    reason: str = Field(min_length=1, max_length=500)
    confidence: Confidence
    question: str | None = Field(default=None, max_length=400)
    options: list[str] = []


class ClassifiedItem(BaseModel):
    model_config = ConfigDict(use_enum_values=True)

    id: str
    title: str
    description: str
    category: Category | CoverageArea
    classification: Classification
    # An exact part of the client's message. Always null for missing items.
    source_text: str | None
    reason: str
    confidence: Confidence
    clarification_needed: bool
    question: str | None = None
    options: list[str] = []
    # True when the rules did not accept the AI's answer and a person should look at it.
    needs_review: bool = False

    @model_validator(mode="after")
    def check_evidence(self) -> Self:
        if (self.classification == "missing") != (self.source_text is None):
            raise ValueError("Only missing items may have no source_text.")
        if self.clarification_needed != (self.question is not None):
            raise ValueError("Items that need clarification must have a question.")
        return self


class ClarificationQuestion(BaseModel):
    item_id: str
    question: str
    options: list[str]


class ValidationWarning(BaseModel):
    code: Literal["evidence_not_found", "not_classified", "rule_applied", "suggestion_removed", "invalid_item"]
    message: str


class ClassificationSummary(BaseModel):
    confirmed: int
    unclear: int
    missing: int
    needs_review: int


class ClassificationResponse(BaseModel):
    confirmed: list[ClassifiedItem]
    unclear: list[ClassifiedItem]
    missing: list[ClassifiedItem]
    # Every question once, most important first.
    clarification_questions: list[ClarificationQuestion]
    validation_warnings: list[ValidationWarning]
    summary: ClassificationSummary


def ai_classification_schema() -> dict:
    """JSON schema sent to the AI."""
    text = {"type": "string"}
    confidence = {"type": "string", "enum": ["high", "medium", "low"]}
    question = {"type": ["string", "null"], "description": "One short question for the client, or null."}
    options = {"type": "array", "items": text, "description": "Two to four short answers, or an empty list."}
    return {
        "type": "object",
        "properties": {
            "points": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "id": {"type": "string", "description": "The id of the extracted point."},
                        "reason": {"type": "string", "description": "Why it is confirmed or unclear."},
                        "classification": {"type": "string", "enum": ["confirmed", "unclear"]},
                        "title": {"type": "string", "description": "A name of a few words."},
                        "confidence": confidence,
                        "question": question,
                        "options": options,
                    },
                    "required": ["id", "reason", "classification", "title", "confidence"],
                },
            },
            "missing": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "area": {"type": "string", "enum": [area.value for area in CoverageArea]},
                        "title": {"type": "string", "description": "What is not known, in a few words."},
                        "reason": {"type": "string", "description": "Why it matters for this project."},
                        "confidence": confidence,
                        "question": question,
                        "options": options,
                    },
                    "required": ["area", "title", "reason", "confidence", "question"],
                },
            },
        },
        "required": ["points", "missing"],
    }
