"""The only file that talks to Gemini. Swap this class to use another AI provider."""

import asyncio
import logging
import random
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


# These problems often affect one model only.
TRY_NEXT_MODEL = {"ai_busy", "ai_unavailable", "rate_limited", "timeout"}

ATTEMPTS_PER_MODEL = 2
RETRY_DELAY_SECONDS = 1.5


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

        models = [self._settings.gemini_model]
        fallback = self._settings.gemini_fallback_model.strip()
        if fallback and fallback not in models:
            models.append(fallback)

        # The models share the time limit, so a stuck first model leaves time for the second.
        seconds_per_model = self._settings.llm_timeout_seconds / len(models)

        for position, model in enumerate(models, start=1):
            try:
                return await self._ask_model(model, seconds_per_model, api_key, system, prompt, schema)
            except errors.AnalysisError as error:
                if error.code not in TRY_NEXT_MODEL or position == len(models):
                    raise
                logger.warning("%s failed (%s), trying %s", model, error.code, models[position])
        raise errors.service_unavailable()

    async def _ask_model(
        self, model: str, seconds: float, api_key: str, system: str, prompt: str, schema: dict
    ) -> str:
        """Asks one model, and asks again once if it is only busy."""
        try:
            async with asyncio.timeout(seconds):
                for attempt in range(1, ATTEMPTS_PER_MODEL + 1):
                    try:
                        return _read_text(await self._call(model, api_key, system, prompt, schema))
                    except genai_errors.APIError as exc:
                        # The provider's message can repeat request content, so only the code is logged.
                        logger.warning("%s returned an error: code=%s status=%s", model, exc.code, exc.status)
                        error = _translate_api_error(exc)
                        if error.code != "ai_busy" or attempt == ATTEMPTS_PER_MODEL:
                            raise error from None
                        await asyncio.sleep(RETRY_DELAY_SECONDS + random.random())
        except errors.AnalysisError:
            raise
        except TimeoutError:
            raise errors.timed_out() from None
        except Exception as exc:
            logger.warning("%s call failed: %s", model, type(exc).__name__)
            if "Timeout" in type(exc).__name__:
                raise errors.timed_out() from None
            raise errors.service_unavailable() from None
        raise errors.service_busy()

    async def _call(self, model: str, api_key: str, system: str, prompt: str, schema: dict):
        client = genai.Client(api_key=api_key)
        async with client.aio as session:
            return await session.models.generate_content(
                model=model,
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
    if exc.code == 503:
        return errors.service_busy()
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
