"""The Interpretation Lab. Projects live in the browser, so nothing is stored here."""

from typing import Annotated

from fastapi import APIRouter, Depends

from app.core.config import Settings, get_settings
from app.schemas.collision import ComparisonRequest, ComparisonResponse
from app.schemas.interpretation import InterpretationRequest, InterpretationRun
from app.services.collision_comparison_service import compare_runs
from app.services.interpretation_service import run_interpretation
from app.services.llm_service import GeminiService, LLMService

router = APIRouter(prefix="/api/interpretation", tags=["interpretation"])


def without_fallback(settings: Settings) -> Settings:
    """A second model would make the runs unequal, so the Lab only ever uses the main one."""
    return settings.model_copy(update={"gemini_fallback_model": ""})


def get_lab_llm_service(settings: Annotated[Settings, Depends(get_settings)]) -> LLMService:
    return GeminiService(without_fallback(settings))


@router.post("/run", response_model=InterpretationRun)
async def run(
    body: InterpretationRequest,
    llm: Annotated[LLMService, Depends(get_lab_llm_service)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> InterpretationRun:
    """Makes one run. The website calls it three times at once, so each run succeeds or fails alone."""
    return await run_interpretation(body, llm, settings)


@router.post("/compare", response_model=ComparisonResponse)
async def compare(
    body: ComparisonRequest,
    llm: Annotated[LLMService, Depends(get_lab_llm_service)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> ComparisonResponse:
    return await compare_runs(body, llm, settings)
