"""Validation guardrails for Phase 6 blueprints and illustrative alternatives.

Never promotes AI assumptions or proposals into confirmed requirements.
"""

import re

from app.schemas.blueprint import BlueprintResponse
from app.schemas.brief import ReviewedItem
from app.schemas.classification import NOT_MENTIONED
from app.schemas.visual_preview import AlternativePreview

_SPECULATIVE_COST_OR_TIME = re.compile(
    r"(?:\$|₹|€|£|\b(?:usd|inr|eur|gbp|dollars?|rupees?)\b\s*\d|\b\d+\s*(?:hours?|days?|weeks?|months?)\b)",
    re.IGNORECASE,
)


def settle_reviewed_items(items: list[ReviewedItem]) -> list[ReviewedItem]:
    """Keeps a gap open if marked confirmed without any evidence or written agreement."""
    settled: list[ReviewedItem] = []
    for item in items:
        if item.classification == "confirmed" and item.source_text is None and item.description == NOT_MENTIONED:
            settled.append(
                item.model_copy(
                    update={
                        "classification": "missing",
                        "reason": "Marked as confirmed, but its description does not say what was agreed.",
                    }
                )
            )
        else:
            settled.append(item)
    return settled


def validate_blueprint_response(response: BlueprintResponse, request: str) -> BlueprintResponse:
    """Verifies that no ungrounded or proposed item is marked confirmed."""
    warnings = list(response.warnings)

    for element in response.elements:
        if element.status == "confirmed":
            if element.provenance not in ("client_confirmed", "user_approved"):
                raise ValueError(f"Confirmed element {element.id} must have client or user-approved provenance.")
            if element.source_text is not None and element.source_text not in request:
                raise ValueError(f"Element {element.id} references a quote not found in the client's message.")
            if element.source_text is None and element.provenance != "user_approved":
                raise ValueError(f"Confirmed element {element.id} without a quote must be user_approved.")

        if element.status == "proposed" and element.provenance == "client_confirmed":
            raise ValueError(f"Proposed element {element.id} cannot be marked client_confirmed.")

    return response.model_copy(update={"warnings": warnings})


def validate_alternatives(alternatives: list[AlternativePreview]) -> list[AlternativePreview]:
    """Ensures all alternatives are non-functional, labeled as proposals, and free of speculative costs/timelines."""
    cleaned: list[AlternativePreview] = []
    for alt in alternatives:
        summary = _SPECULATIVE_COST_OR_TIME.sub("[unspecified]", alt.summary)
        undecided = [_SPECULATIVE_COST_OR_TIME.sub("[unspecified]", item) for item in alt.undecided_details]
        cleaned.append(
            alt.model_copy(
                update={
                    "summary": summary,
                    "proposal_label": "Illustrative proposal — not confirmed",
                    "provenance": "ai_suggested",
                    "is_functional": False,
                    "undecided_details": undecided,
                }
            )
        )
    return cleaned
