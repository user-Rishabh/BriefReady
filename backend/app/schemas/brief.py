"""Data shapes for the project brief."""

from typing import Literal, Self

from pydantic import BaseModel, Field, field_validator, model_validator

from app.schemas.classification import Classification, CoverageArea
from app.schemas.communication import ClientMessages, PrioritisedQuestion
from app.schemas.deliverables import Deliverable, WaitingDeliverable
from app.schemas.request import ExtractionRequest
from app.schemas.requirements import Category

MAX_ITEMS = 130

BriefSection = Literal[
    "overview",
    "scope",
    "exclusions",
    "constraints",
    "client_responsibilities",
    "developer_responsibilities",
    "undecided_responsibilities",
    "unresolved",
]
EntryStatus = Literal["confirmed", "to_be_confirmed", "not_specified"]


class ReviewedItem(BaseModel):
    """A classified point as it stands after the user's review."""

    id: str = Field(min_length=1, max_length=60)
    title: str = Field(min_length=1, max_length=300)
    description: str = Field(min_length=1, max_length=500)
    category: Category | CoverageArea
    classification: Classification
    ai_classification: Classification
    source_text: str | None = None
    reason: str = Field(max_length=600)
    question: str | None = Field(default=None, max_length=400)
    options: list[str] = Field(default=[], max_length=8)
    edited_by_user: bool = False


class BriefRequest(ExtractionRequest):
    """The original message and the latest reviewed points. Removed suggestions are not sent."""

    project_name: str = Field(default="", max_length=80)
    items: list[ReviewedItem] = Field(max_length=MAX_ITEMS)

    @field_validator("items")
    @classmethod
    def check_ids(cls, items: list[ReviewedItem]) -> list[ReviewedItem]:
        if len({item.id for item in items}) != len(items):
            raise ValueError("Each point needs its own id.")
        return items

    @model_validator(mode="after")
    def check_evidence(self) -> Self:
        for item in self.items:
            if item.source_text is not None and (
                not item.source_text.strip() or item.source_text not in self.request
            ):
                raise ValueError("A quote is not in the client's message, so the brief was not made.")
            if item.classification == "missing" and item.source_text is not None:
                raise ValueError("A missing point cannot have a quote.")
            if item.classification == "unclear" and item.source_text is None and not item.edited_by_user:
                raise ValueError("An unclear point needs a quote from the client.")
            if item.classification == "confirmed" and not item.edited_by_user:
                if item.source_text is None or item.ai_classification != "confirmed":
                    raise ValueError("A confirmed point needs a quote from the client or your own approval.")
        return self


class BriefEntry(BaseModel):
    id: str
    section: BriefSection
    # The kind of information, such as "budget".
    category: str
    text: str
    status: EntryStatus
    source_text: str | None
    # What the AI said in the review, kept for traceability.
    ai_classification: Classification
    # True when the user, not the client's message, is the source of the confirmation.
    confirmed_by_user: bool
    reason: str | None = None
    question: str | None = None

    @model_validator(mode="after")
    def check_scope(self) -> Self:
        if self.section in ("scope", "exclusions", "client_responsibilities", "developer_responsibilities"):
            if self.status != "confirmed":
                raise ValueError("Only confirmed points can be part of the agreed scope.")
            if self.source_text is None and not self.confirmed_by_user:
                raise ValueError("A confirmed point needs a quote or the user's approval.")
        return self


class BriefResponse(BaseModel):
    title: str
    entries: list[BriefEntry]
    deliverables: list[Deliverable]
    waiting_deliverables: list[WaitingDeliverable]
    questions: list[PrioritisedQuestion]
    messages: ClientMessages
