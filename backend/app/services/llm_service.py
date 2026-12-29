"""The only file that talks to Gemini. Swap this class to use another AI provider."""

import asyncio
import logging
from typing import Protocol

from google import genai
from google.genai import errors as genai_errors
from google.genai import types

from app.core import errors
from app.core.config import Settings

logger = logging.getLogger("briefready.llm")

BLOCKED_REASONS = {
    types.FinishReason.SAFETY,
    types.FinishReason.BLOCKLIST,
    types.FinishReason.PROHIBITED_CONTENT,
    types.FinishReason.SPII,
}


class LLMService(Protocol):
    async def generate_json(self, *, system: str, prompt: str, schema: dict) -> str:
        """Returns the raw JSON text, or raises AnalysisError."""
        ...


class GeminiService:
    def __init__(self, settings: Settings) -> None:
        self._settings = settings

    async def generate_json(self, *, system: str, prompt: str, schema: dict) -> str:
        api_key = self._settings.gemini_api_key.get_secret_value().strip()
        if not api_key:
            raise errors.not_configured()

        try:
            async with asyncio.timeout(self._settings.llm_timeout_seconds):
                response = await self._call(api_key, system, prompt, schema)
        except TimeoutError:
            raise errors.timed_out() from None
        except genai_errors.APIError as exc:
            # The provider's message can repeat request content, so only the code is logged.
            logger.warning("Gemini returned an error: code=%s status=%s", exc.code, exc.status)
            raise _translate_api_error(exc) from None
        except Exception as exc:
            logger.warning("Gemini call failed: %s", type(exc).__name__)
            if "Timeout" in type(exc).__name__:
                raise errors.timed_out() from None
            raise errors.service_unavailable() from None

        return _read_text(response)

    async def _call(self, api_key: str, system: str, prompt: str, schema: dict):
        client = genai.Client(api_key=api_key)
        async with client.aio as session:
            return await session.models.generate_content(
                model=self._settings.gemini_model,
                contents=prompt,
                config=types.GenerateContentConfig(
                    system_instruction=system,
                    response_mime_type="application/json",
                    response_json_schema=schema,
                    max_output_tokens=16384,
                    thinking_config=types.ThinkingConfig(
                        thinking_level=types.ThinkingLevel(self._settings.gemini_thinking_level.upper())
                    ),
                ),
            )


def _translate_api_error(exc: genai_errors.APIError) -> errors.AnalysisError:
    if exc.code in (401, 403) or (exc.code == 400 and "api key" in (exc.message or "").lower()):
        return errors.not_configured()
    if exc.code == 404:
        return errors.model_unavailable()
    if exc.code == 429:
        return errors.rate_limited()
    if exc.code in (408, 504):
        return errors.timed_out()
    return errors.service_unavailable()


def _read_text(response: types.GenerateContentResponse) -> str:
    if response.prompt_feedback and response.prompt_feedback.block_reason:
        raise errors.content_blocked()
    if not response.candidates:
        raise errors.invalid_ai_output()
    if response.candidates[0].finish_reason in BLOCKED_REASONS:
        raise errors.content_blocked()
    if not response.text:
        raise errors.invalid_ai_output()
    return response.text
