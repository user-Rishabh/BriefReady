"""Data shapes for one independent interpretation of a client's request."""

from datetime import datetime
from enum import StrEnum
from typing import Literal, Self
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.schemas.request import ExtractionRequest

MAX_ITEMS = 60

RunNumber = Literal[1, 2, 3]
RUN_NUMBERS: tuple[RunNumber, ...] = (1, 2, 3)
InterpretationType = Literal["explicit", "inferred", "unresolved"]
Confidence = Literal["high", "medium", "low"]


class Aspect(StrEnum):
    # Project understanding
    PROJECT_TYPE = "project_type"
    OBJECTIVE = "objective"
    AUDIENCE = "audience"
    OUTCOME = "outcome"
    # Pages and components
    PAGE = "page"
    PAGE_SECTION = "page_section"
    COMPONENT = "component"
    NAVIGATION = "navigation"
    # Functional requirements
    FEATURE = "feature"
    USER_ACTION = "user_action"
    WORKFLOW = "workflow"
    BEHAVIOUR = "behaviour"
    # Responsibilities
    CLIENT_RESPONSIBILITY = "client_responsibility"
    DEVELOPER_RESPONSIBILITY = "developer_responsibility"
    EXTERNAL_DEPENDENCY = "external_dependency"
    UNASSIGNED_RESPONSIBILITY = "unassigned_responsibility"
    # Constraints
    BUDGET = "budget"
    DEADLINE = "deadline"
    DESIGN = "design"
    TECHNOLOGY = "technology"
    OTHER_CONSTRAINT = "other_constraint"
    # Unresolved decisions
    AMBIGUOUS_REQUIREMENT = "ambiguous_requirement"
    MISSING_INFORMATION = "missing_information"


UNRESOLVED_ASPECTS = {Aspect.AMBIGUOUS_REQUIREMENT, Aspect.MISSING_INFORMATION}


class DraftInterpretation(BaseModel):
    """One item as the AI returns it, before its evidence has been checked."""

    title: str = Field(min_length=1, max_length=120, description="The decision, in a few neutral words.")
    description: str = Field(
        min_length=1, max_length=400, description="What you would build or assume for this decision, in one sentence."
    )
    category: Aspect
    interpretation_type: InterpretationType = Field(
        description="explicit if the client said it, inferred if it is your own reading, unresolved if you cannot decide."
    )
    source_text: str | None = Field(
        default=None, description="Words copied character for character from the message, or null if there are none."
    )
    confidence: Confidence


class InterpretationItem(BaseModel):
    """A checked item. source_text is an exact part of the message, and explicit items always have one."""

    model_config = ConfigDict(extra="forbid")

    id: str = Field(pattern=r"^run-[123]-\d{1,3}$")
    title: str = Field(min_length=1, max_length=400)
    description: str = Field(min_length=1, max_length=1000)
    category: Aspect
    interpretation_type: InterpretationType
    source_text: str | None
    confidence: Confidence

    @model_validator(mode="after")
    def explicit_needs_evidence(self) -> Self:
        if self.interpretation_type == "explicit" and not self.source_text:
            raise ValueError("An explicit interpretation needs the client's words.")
        return self


class RunSettings(BaseModel):
    """Everything that could make two runs differ, apart from chance. All three runs must have the same settings."""

    model_config = ConfigDict(extra="forbid", protected_namespaces=())

    provider: Literal["Google Gemini"] = "Google Gemini"
    model: str = Field(max_length=100)
    thinking_level: str = Field(max_length=20)
    # The app leaves the temperature at the model's own default.
    temperature: Literal["model default"] = "model default"
    prompt_version: str = Field(max_length=40)
    # Short hashes, so that equal inputs can be shown without storing them again.
    instructions_hash: str = Field(max_length=64)
    schema_hash: str = Field(max_length=64)
    request_hash: str = Field(max_length=64)


class InterpretationWarning(BaseModel):
    model_config = ConfigDict(extra="forbid")

    code: Literal["evidence_not_found", "unsupported_detail", "invalid_item"]
    message: str = Field(max_length=700)


class InterpretationRequest(ExtractionRequest):
    """Only the client's message can be sent. Extra fields are refused, so earlier AI results cannot reach a run."""

    # One key for each press of Run. The same run of the same session is never started twice at once.
    session_id: UUID
    run_number: RunNumber


class InterpretationRun(BaseModel):
    model_config = ConfigDict(extra="forbid")

    run_id: UUID
    run_number: RunNumber
    started_at: datetime
    finished_at: datetime
    settings: RunSettings
    output_hash: str = Field(max_length=64)
    items: list[InterpretationItem] = Field(min_length=1, max_length=MAX_ITEMS)
    warnings: list[InterpretationWarning] = Field(default=[], max_length=MAX_ITEMS + 1)


def ai_interpretation_schema() -> dict:
    fields = DraftInterpretation.model_fields
    return {
        "type": "object",
        "properties": {
            "items": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "title": {"type": "string", "description": fields["title"].description},
                        "description": {"type": "string", "description": fields["description"].description},
                        "category": {"type": "string", "enum": [aspect.value for aspect in Aspect]},
                        "interpretation_type": {
                            "type": "string",
                            "enum": ["explicit", "inferred", "unresolved"],
                            "description": fields["interpretation_type"].description,
                        },
                        "source_text": {"type": ["string", "null"], "description": fields["source_text"].description},
                        "confidence": {"type": "string", "enum": ["high", "medium", "low"]},
                    },
                    "required": ["title", "description", "category", "interpretation_type", "source_text", "confidence"],
                },
            }
        },
        "required": ["items"],
    }
