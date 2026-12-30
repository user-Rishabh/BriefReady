"""Stateless Phase 6 Visual Blueprint & Alternative Preview routes."""

from typing import Annotated

from fastapi import APIRouter, Depends

from app.api.routes.analysis import get_llm_service
from app.schemas.blueprint import BlueprintRequest, BlueprintResponse
from app.schemas.visual_preview import AlternativesRequest, AlternativesResponse
from app.services.blueprint_service import build_blueprint
from app.services.llm_service import LLMService
from app.services.visual_alternative_service import generate_alternatives

router = APIRouter(prefix="/api/blueprint", tags=["blueprint"])


@router.post("/generate", response_model=BlueprintResponse)
async def generate(body: BlueprintRequest) -> BlueprintResponse:
    """Deterministically builds a Visual Blueprint from reviewed Phase 3 items and Phase 5 collisions."""
    return build_blueprint(body)


@router.post("/refresh", response_model=BlueprintResponse)
async def refresh(body: BlueprintRequest) -> BlueprintResponse:
    """Rebuilds the blueprint from updated reviewed items. Does not use AI."""
    return build_blueprint(body)


@router.post("/alternatives", response_model=AlternativesResponse)
async def alternatives(
    body: AlternativesRequest, llm: Annotated[LLMService, Depends(get_llm_service)]
) -> AlternativesResponse:
    """Returns illustrative, non-functional alternatives for an unresolved requirement."""
    return await generate_alternatives(body, llm)
