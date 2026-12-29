import asyncio

import pytest
from fastapi.testclient import TestClient
from google.genai import errors as genai_errors
from google.genai import types

from app.core import errors
from app.core.config import Settings
from app.core.errors import AnalysisError
from app.main import MAX_BODY_BYTES, app
from app.services import llm_service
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
        errors.service_busy(),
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
    monkeypatch.setattr(llm_service, "RETRY_DELAY_SECONDS", 0)
    monkeypatch.setattr(llm_service.random, "random", lambda: 0)
    settings = Settings(
        _env_file=None, gemini_api_key=key, llm_timeout_seconds=timeout, gemini_fallback_model=""
    )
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
        (api_error(503), "ai_busy"),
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


def run_with_fallback(monkeypatch, outcomes, timeout=1.0):
    """Runs with a main and a second model. Returns the text and the models that were asked."""
    asked = []

    async def fake_call(self, model, *args):
        asked.append(model)
        outcome = outcomes[model].pop(0)
        if outcome == "slow":
            await asyncio.sleep(5)
        if isinstance(outcome, Exception):
            raise outcome
        return outcome

    monkeypatch.setattr(GeminiService, "_call", fake_call)
    monkeypatch.setattr(llm_service, "RETRY_DELAY_SECONDS", 0)
    monkeypatch.setattr(llm_service.random, "random", lambda: 0)
    settings = Settings(
        _env_file=None,
        gemini_api_key="k",
        gemini_model="main",
        gemini_fallback_model="second",
        llm_timeout_seconds=timeout,
    )
    try:
        text = asyncio.run(GeminiService(settings).generate_json(system="", prompt="", schema={}))
    except AnalysisError as error:
        text = error.code
    return text, asked


def test_busy_model_is_asked_again(monkeypatch):
    outcomes = {"main": [api_error(503), reply("ok")]}
    assert run_with_fallback(monkeypatch, outcomes) == ("ok", ["main", "main"])


def test_second_model_is_used_when_the_first_stays_busy(monkeypatch):
    outcomes = {"main": [api_error(503), api_error(503)], "second": [reply("ok")]}
    assert run_with_fallback(monkeypatch, outcomes) == ("ok", ["main", "main", "second"])


@pytest.mark.parametrize("problem", [api_error(429), api_error(500), "slow", ConnectionError()])
def test_second_model_is_used_at_once_for_other_failures(monkeypatch, problem):
    outcomes = {"main": [problem], "second": [reply("ok")]}
    assert run_with_fallback(monkeypatch, outcomes, timeout=0.2) == ("ok", ["main", "second"])


@pytest.mark.parametrize(
    ("problem", "code"), [(api_error(403), "not_configured"), (reply(reason="SAFETY"), "content_blocked")]
)
def test_second_model_is_not_used_when_it_cannot_help(monkeypatch, problem, code):
    assert run_with_fallback(monkeypatch, {"main": [problem]}) == (code, ["main"])


def test_both_models_busy(monkeypatch):
    outcomes = {"main": [api_error(503)] * 2, "second": [api_error(503)] * 2}
    assert run_with_fallback(monkeypatch, outcomes)[0] == "ai_busy"
