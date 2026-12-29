import json

import pytest
from fastapi.testclient import TestClient

from app.api.routes.analysis import get_llm_service
from app.main import app


class FakeLLM:
    """Stands in for Gemini. Each reply is JSON data, raw text, or an exception to raise."""

    def __init__(self, *replies) -> None:
        self.replies = list(replies)
        self.prompts: list[str] = []

    async def generate_json(self, *, system: str, prompt: str, schema: dict) -> str:
        self.prompts.append(prompt)
        reply = self.replies.pop(0)
        if isinstance(reply, Exception):
            raise reply
        return reply if isinstance(reply, str) else json.dumps(reply)


def item(category, requirement, source_text, extraction_type="explicit", notes=None) -> dict:
    return {
        "requirement": requirement,
        "category": category,
        "source_text": source_text,
        "extraction_type": extraction_type,
        "notes": notes,
    }


@pytest.fixture
def call_api():
    """Posts a message to the real app, with the AI replaced by the given replies."""

    def call(message, *replies):
        llm = FakeLLM(*replies)
        app.dependency_overrides[get_llm_service] = lambda: llm
        response = TestClient(app).post("/api/analysis/extract", json={"request": message})
        response.llm = llm
        return response

    yield call
    app.dependency_overrides.clear()
