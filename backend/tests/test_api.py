import asyncio

import pytest
from fastapi.testclient import TestClient
from google.genai import errors as genai_errors
from google.genai import types

from app.core import errors
from app.core.config import Settings
from app.core.errors import AnalysisError
from app.main import MAX_BODY_BYTES, app
from app.services.llm_service import GeminiService
from tests.conftest import item
from tests.samples import BAKERY

GOOD_REPLY = {"items": [item("page", "Menu", "menu")]}
URL = "/api/analysis/extract"


def test_health():
    body = TestClient(app).get("/health").json()
    assert body["status"] == "ok"


@pytest.mark.parametrize("message", ["", "      ", "too short", "x" * 5001])
def test_invalid_requests_are_rejected_without_calling_the_ai(call_api, message):
    response = call_api(message)
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "invalid_request"
    assert response.llm.prompts == []


@pytest.mark.parametrize("body", [{}, {"request": 5}, {"request": BAKERY, "extra": 1}])
def test_wrong_body_shape(body):
    response = TestClient(app).post(URL, json=body)
    assert response.status_code == 422
    assert "bakery" not in response.text


def test_oversized_body():
    response = TestClient(app).post(URL, content=b"x" * (MAX_BODY_BYTES + 1))
    assert response.status_code == 413


@pytest.mark.parametrize("bad", ["not json", '{"items": ', "[]", '{"items": null}', "null"])
def test_malformed_output_is_retried_once(call_api, bad):
    response = call_api(BAKERY, bad, GOOD_REPLY)
    assert response.status_code == 200
    assert len(response.llm.prompts) == 2


def test_repeated_malformed_output_is_an_error(call_api):
    response = call_api(BAKERY, "not json", "still not json")
    assert response.status_code == 502
    assert response.json() == errors.invalid_ai_output().to_body()


@pytest.mark.parametrize(
    "error",
    [
        errors.not_configured(),
        errors.model_unavailable(),
        errors.rate_limited(),
        errors.timed_out(),
        errors.service_unavailable(),
        errors.content_blocked(),
    ],
    ids=lambda error: error.code,
)
def test_ai_errors_reach_the_user_cleanly(call_api, error):
    response = call_api(BAKERY, error)
    assert response.status_code == error.status_code
    assert response.json() == error.to_body()


def test_cors_allows_only_the_frontend():
    client = TestClient(app)

    def preflight(origin):
        return client.options(URL, headers={"Origin": origin, "Access-Control-Request-Method": "POST"})

    assert preflight("http://localhost:3000").headers["access-control-allow-origin"] == "http://localhost:3000"
    assert "access-control-allow-origin" not in preflight("https://example.com").headers


# Gemini adapter


def run_gemini(monkeypatch, outcome, timeout=1.0, key="test-key"):
    async def fake_call(self, *args):
        if isinstance(outcome, Exception):
            raise outcome
        if outcome == "slow":
            await asyncio.sleep(5)
        return outcome

    monkeypatch.setattr(GeminiService, "_call", fake_call)
    settings = Settings(_env_file=None, gemini_api_key=key, llm_timeout_seconds=timeout)
    return asyncio.run(GeminiService(settings).generate_json(system="", prompt="", schema={}))


def reply(text=None, reason="STOP"):
    parts = [types.Part(text=text)] if text else []
    return types.GenerateContentResponse(
        candidates=[types.Candidate(content=types.Content(parts=parts), finish_reason=reason)]
    )


def api_error(code, message="Something"):
    return genai_errors.APIError(code, {"error": {"code": code, "message": message, "status": "X"}})


def test_gemini_success(monkeypatch):
    assert run_gemini(monkeypatch, reply('{"items": []}')) == '{"items": []}'


@pytest.mark.parametrize(
    ("outcome", "code"),
    [
        (api_error(400, "API key not valid. Please pass a valid API key."), "not_configured"),
        (api_error(403), "not_configured"),
        (api_error(404), "model_unavailable"),
        (api_error(429), "rate_limited"),
        (api_error(500), "ai_unavailable"),
        (api_error(504), "timeout"),
        (ConnectionError("offline"), "ai_unavailable"),
        (reply(reason="SAFETY"), "content_blocked"),
        (reply(), "invalid_ai_output"),
        (types.GenerateContentResponse(candidates=[]), "invalid_ai_output"),
    ],
)
def test_gemini_failures(monkeypatch, outcome, code):
    with pytest.raises(AnalysisError) as caught:
        run_gemini(monkeypatch, outcome)
    assert caught.value.code == code


def test_gemini_timeout(monkeypatch):
    with pytest.raises(AnalysisError) as caught:
        run_gemini(monkeypatch, "slow", timeout=0.05)
    assert caught.value.code == "timeout"


def test_missing_key(monkeypatch):
    with pytest.raises(AnalysisError) as caught:
        run_gemini(monkeypatch, reply("{}"), key="  ")
    assert caught.value.code == "not_configured"
