from typing import Annotated

from fastapi import APIRouter, Depends

from app.core.config import Settings, get_settings
from app.schemas.request import ExtractionRequest
from app.schemas.requirements import ExtractionResponse
from app.services.extraction_service import extract_requirements
from app.services.llm_service import GeminiService, LLMService

router = APIRouter(prefix="/api/analysis", tags=["analysis"])


def get_llm_service(settings: Annotated[Settings, Depends(get_settings)]) -> LLMService:
    return GeminiService(settings)


@router.post("/extract", response_model=ExtractionResponse)
async def extract(
    body: ExtractionRequest, llm: Annotated[LLMService, Depends(get_llm_service)]
) -> ExtractionResponse:
    return await extract_requirements(body.request, llm)
