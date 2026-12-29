from typing import Annotated

from fastapi import APIRouter, Depends

from app.api.routes.analysis import get_llm_service
from app.schemas.brief import BriefRequest, BriefResponse
from app.schemas.communication import MessageRequest, MessageResponse
from app.services.brief_generation_service import build_brief
from app.services.client_message_service import write_message
from app.services.llm_service import LLMService

router = APIRouter(prefix="/api/brief", tags=["brief"])


@router.post("/generate", response_model=BriefResponse)
async def generate(body: BriefRequest) -> BriefResponse:
    """Builds the brief, checklist, questions and standard messages. Does not use AI."""
    return build_brief(body)


@router.post("/message", response_model=MessageResponse)
async def message(body: MessageRequest, llm: Annotated[LLMService, Depends(get_llm_service)]) -> MessageResponse:
    """Builds the client message again. Uses AI only when reword is true."""
    return await write_message(body, llm)
