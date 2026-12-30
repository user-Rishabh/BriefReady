"""Data shapes for Phase 6: Website with Holes & Visual Blueprint."""

from typing import Literal, Self

from pydantic import BaseModel, Field, field_validator, model_validator

from app.schemas.brief import MAX_ITEMS, ReviewedItem
from app.schemas.request import ExtractionRequest

ProjectCategory = Literal[
    "business_website",
    "ecommerce_website",
    "web_app",
    "mobile_app",
    "dashboard",
    "other",
]

ElementStatus = Literal["confirmed", "unclear", "missing", "proposed"]
Provenance = Literal["client_confirmed", "user_approved", "user_proposed", "ai_suggested"]
ContainerKind = Literal["page", "screen", "panel", "overview_group"]
ElementKind = Literal[
    "navigation",
    "section",
    "feature",
    "component",
    "constraint",
    "responsibility",
    "placeholder",
]


class BlueprintCollision(BaseModel):
    """An unresolved Phase 5 Interpretation Lab decision surfaced in the blueprint."""

    decision_id: str = Field(min_length=1, max_length=60)
    title: str = Field(min_length=1, max_length=200)
    status: str = Field(min_length=1, max_length=40)
    explanation: str = Field(default="", max_length=600)
    question: str = Field(default="", max_length=400)
    evidence: list[str] = Field(default_factory=list, max_length=10)


class BlueprintElement(BaseModel):
    """One requirement, section, feature, or visible hole inside a blueprint container."""

    id: str
    title: str
    description: str
    category: str
    status: ElementStatus
    provenance: Provenance
    source_text: str | None = None
    reason: str | None = None
    question: str | None = None
    options: list[str] = Field(default_factory=list)
    container_id: str
    kind: ElementKind
    collision_ids: list[str] = Field(default_factory=list)


class BlueprintContainer(BaseModel):
    """A page, screen, dashboard panel, or structured overview group."""

    id: str
    title: str
    kind: ContainerKind
    status: ElementStatus
    provenance: Provenance
    source_text: str | None = None
    description: str
    element_ids: list[str] = Field(default_factory=list)
    in_navigation: bool = False


class BlueprintSummary(BaseModel):
    confirmed_count: int
    unclear_count: int
    missing_count: int
    collision_count: int
    total_containers: int


class BlueprintRequest(ExtractionRequest):
    """Input to deterministically construct or refresh a Visual Blueprint."""

    project_name: str = Field(default="", max_length=80)
    items: list[ReviewedItem] = Field(max_length=MAX_ITEMS)
    collisions: list[BlueprintCollision] = Field(default_factory=list, max_length=50)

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
                raise ValueError("A quote is not in the client's message, so the blueprint was not made.")
            if item.classification == "missing" and item.source_text is not None:
                raise ValueError("A missing point cannot have a quote.")
            if item.classification == "unclear" and item.source_text is None and not item.edited_by_user:
                raise ValueError("An unclear point needs a quote from the client.")
            if item.classification == "confirmed" and not item.edited_by_user:
                if item.source_text is None or item.ai_classification != "confirmed":
                    raise ValueError("A confirmed point needs a quote from the client or your own approval.")
        return self


class BlueprintResponse(BaseModel):
    project_category: ProjectCategory
    project_category_reason: str
    title: str
    containers: list[BlueprintContainer]
    elements: list[BlueprintElement]
    collisions: list[BlueprintCollision]
    summary: BlueprintSummary
    warnings: list[str] = Field(default_factory=list)
