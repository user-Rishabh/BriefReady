"""Gets JSON of an agreed shape from the AI."""

import json
import logging
from collections.abc import Callable

from app.core import errors
from app.services.llm_service import LLMService

logger = logging.getLogger("briefready.llm")

MAX_ATTEMPTS = 2


async def ask_for_json(
    llm: LLMService, *, system: str, prompt: str, schema: dict, is_expected: Callable[[dict], bool]
) -> dict:
    """Asks again once if the AI returns something that is not the agreed JSON."""
    for attempt in range(1, MAX_ATTEMPTS + 1):
        text = await llm.generate_json(system=system, prompt=prompt, schema=schema)
        try:
            data = json.loads(text)
        except json.JSONDecodeError:
            data = None

        if isinstance(data, dict) and is_expected(data):
            return data
        logger.warning("AI output was not in the agreed format (attempt %d of %d)", attempt, MAX_ATTEMPTS)

    raise errors.invalid_ai_output()
