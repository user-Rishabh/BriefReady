"""Data shapes for Phase 6 Visual Previews & Alternative Comparisons."""

from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.blueprint import ProjectCategory

PreviewKind = Literal[
    "form",
    "messaging",
    "checkout",
    "auth",
    "navigation",
    "dashboard_panel",
    "generic",
]


class PreviewField(BaseModel):
    label: str
    value: str
    field_type: Literal["text", "select", "button", "badge", "list", "note"] = "text"


class PreviewBlock(BaseModel):
    heading: str
    items: list[str] = Field(default_factory=list)
    fields: list[PreviewField] = Field(default_factory=list)


class AlternativePreview(BaseModel):
    """One illustrative, non-functional implementation option for an unresolved requirement."""

    id: str
    title: str
    summary: str
    proposal_label: str = "Illustrative proposal — not confirmed"
    provenance: Literal["ai_suggested", "user_proposed"] = "ai_suggested"
    is_functional: Literal[False] = False
    preview_kind: PreviewKind = "generic"
    blocks: list[PreviewBlock] = Field(default_factory=list)
    undecided_details: list[str] = Field(default_factory=list)


class ComparisonRow(BaseModel):
    """One comparison dimension across all generated alternatives."""

    dimension: str
    values: dict[str, str]


class AlternativesRequest(BaseModel):
    request: str = Field(min_length=1, max_length=10000)
    element_id: str = Field(min_length=1, max_length=60)
    title: str = Field(min_length=1, max_length=300)
    description: str = Field(min_length=1, max_length=500)
    category: str = Field(min_length=1, max_length=80)
    source_text: str | None = Field(default=None, max_length=500)
    project_category: ProjectCategory = "other"
    use_ai: bool = False


class AlternativesResponse(BaseModel):
    element_id: str
    original_requirement: str
    alternatives: list[AlternativePreview]
    comparison: list[ComparisonRow]
    source: Literal["template", "ai"]
    notice: str | None = None
