import asyncio
import copy
import json
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.api.routes.interpretation import get_lab_llm_service, without_fallback
from app.core import errors
from app.core.config import Settings
from app.main import app
from app.schemas.interpretation import Aspect, InterpretationRequest, ai_interpretation_schema
from app.services import interpretation_service as service
from app.services.agreement_score_service import judge
from app.services.llm_service import GeminiService
from tests.conftest import FakeLLM
from tests.interpretation_cases import CASES, LabCase, comparison_reply, run_reply
from tests.samples import BAKERY

RUN_URL = "/api/interpretation/run"
COMPARE_URL = "/api/interpretation/compare"
BY_NAME = {case.name: case for case in CASES}


class RecordingLLM(FakeLLM):
    """Also remembers everything else that was sent."""

    def __init__(self, *replies) -> None:
        super().__init__(*replies)
        self.calls: list[tuple[str, str, str]] = []

    async def generate_json(self, *, system: str, prompt: str, schema: dict) -> str:
        self.calls.append((system, prompt, json.dumps(schema)))
        return await super().generate_json(system=system, prompt=prompt, schema=schema)


@pytest.fixture
def lab():
    """Posts to the real app, with the AI replaced by the given replies."""

    def call(url, body, *replies):
        llm = RecordingLLM(*replies)
        app.dependency_overrides[get_lab_llm_service] = lambda: llm
        response = TestClient(app).post(url, json=body)
        response.llm = llm
        return response

    yield call
    app.dependency_overrides.clear()


def item(title="Cake ordering", description="A form", category="workflow", kind="inferred", quote="order cakes") -> dict:
    return {"title": title, "description": description, "category": category, "interpretation_type": kind,
            "source_text": quote, "confidence": "high"}


def run_body(number=1, message=BAKERY, session=None):
    return {"request": message, "session_id": str(session or uuid4()), "run_number": number}


def make_runs(lab, message, replies):
    session = uuid4()
    runs = []
    for number, reply in enumerate(replies, start=1):
        response = lab(RUN_URL, run_body(number, message, session), reply)
        assert response.status_code == 200, response.text
        runs.append(response.json())
    return runs


def compare_case(lab, case: LabCase):
    runs = make_runs(lab, case.message, [run_reply(case, number) for number in (1, 2, 3)])
    response = lab(COMPARE_URL, {"request": case.message, "runs": runs}, comparison_reply(case, runs))
    assert response.status_code == 200, response.text
    return response.json(), runs


def compare(lab, *items, decision):
    """Compares three runs of one item each."""
    runs = make_runs(lab, BAKERY, [{"items": [entry]} for entry in items])
    reply = {"decisions": [{"title": "Cake ordering", "certain": True, "stated_by_client": False, "why": "It is not said.",
                            "question": "How should people order?", **decision}]}
    response = lab(COMPARE_URL, {"request": BAKERY, "runs": runs}, reply)
    assert response.status_code == 200, response.text
    return response.json()


def members(letters):
    return {"members": [{"item_id": f"run-{n}-1", "meaning": letter} for n, letter in enumerate(letters, start=1)]}


# The sample requests


def test_there_are_enough_different_requests():
    assert len(CASES) >= 20 and len(BY_NAME) == len(CASES)
    assert {case.kind for case in CASES} >= {
        "clear request", "vague website", "ambiguous ordering", "ambiguous payment", "unclear user roles",
        "conflicting deadlines", "unclear responsibilities", "technology preference", "very short message",
        "detailed specification",
    }


@pytest.mark.parametrize("case", CASES, ids=lambda case: case.name)
def test_every_sample_request(lab, case):
    result, runs = compare_case(lab, case)
    statuses = {decision["title"]: decision["status"] for decision in result["decisions"]}
    if case.name == "travel_blog":
        assert statuses == {"Pages": "agree", "Shop": "agree"}
    else:
        assert {topic.title: statuses[topic.title] for topic in case.topics} == {t.title: t.expected for t in case.topics}

    for run in runs:
        for entry in run["items"]:
            assert entry["source_text"] is None or entry["source_text"] in case.message
            assert entry["interpretation_type"] != "explicit" or entry["source_text"]
    for decision in result["decisions"]:
        assert decision["question"].endswith("?")
        assert all(quote in case.message for quote in decision["evidence"])
    score = result["score"]
    assert sum(score[status] for status in ("agree", "same_guess", "partially_agree", "disagree", "cannot_determine")) == len(result["decisions"])
    assert score["comparable"] == len(result["decisions"]) - score["cannot_determine"]
    assert score["consistent"] == score["agree"] + score["same_guess"]


# Independent runs


def test_all_three_runs_get_exactly_the_same_input(lab):
    calls = []
    for number in (1, 2, 3):
        response = lab(RUN_URL, run_body(number), {"items": [item()]})
        calls += response.llm.calls
    assert len(calls) == 3
    assert len(set(calls)) == 1
    system, prompt, schema = calls[0]
    assert prompt == f"<client_message>\n{BAKERY}\n</client_message>"
    assert schema == json.dumps(ai_interpretation_schema())
    # Nothing tells a run which one it is, or gives it a role.
    assert "run" not in system.lower().split() and "designer" not in system.lower()


@pytest.mark.parametrize("extra", ["extraction", "classification", "brief", "review", "previous_runs"])
def test_earlier_results_cannot_be_sent_to_a_run(lab, extra):
    response = lab(RUN_URL, {**run_body(), extra: {"points": []}})
    assert response.status_code == 422
    assert response.llm.calls == []


def test_every_run_asks_the_ai_again(lab):
    session = uuid4()
    first = lab(RUN_URL, run_body(1, session=session), {"items": [item()]})
    second = lab(RUN_URL, run_body(1, session=session), {"items": [item(description="WhatsApp")]})
    assert len(first.llm.calls) == len(second.llm.calls) == 1
    assert first.json()["run_id"] != second.json()["run_id"]
    assert first.json()["output_hash"] != second.json()["output_hash"]


def test_settings_are_recorded(lab):
    run = lab(RUN_URL, run_body(), {"items": [item()]}).json()
    assert run["settings"]["prompt_version"] == service.PROMPT_VERSION
    assert run["settings"]["model"] and run["settings"]["temperature"] == "model default"
    assert len({run["settings"][key] for key in ("instructions_hash", "schema_hash", "request_hash")}) == 3
    assert run["started_at"] <= run["finished_at"]


def test_the_lab_never_switches_models(monkeypatch):
    settings = Settings(_env_file=None, gemini_api_key="x", gemini_model="main", gemini_fallback_model="other")
    asked = []

    async def busy(self, model, *args):
        asked.append(model)
        raise errors.service_busy()

    monkeypatch.setattr(GeminiService, "_ask_model", busy)
    with pytest.raises(errors.AnalysisError):
        asyncio.run(GeminiService(without_fallback(settings)).generate_json(system="s", prompt="p", schema={}))
    assert asked == ["main"]
    assert settings.gemini_fallback_model == "other"


def test_the_same_run_is_not_started_twice_at_once():
    class SlowLLM:
        calls = 0

        async def generate_json(self, **_):
            self.calls += 1
            await asyncio.sleep(0.05)
            return json.dumps({"items": [item()]})

    async def scenario():
        llm, session, settings = SlowLLM(), uuid4(), Settings(_env_file=None)

        def start(number):
            body = InterpretationRequest(request=BAKERY, session_id=session, run_number=number)
            return service.run_interpretation(body, llm, settings)

        results = await asyncio.gather(start(1), start(1), start(2), start(3), return_exceptions=True)
        assert [getattr(result, "code", "ok") for result in results] == ["ok", "already_running", "ok", "ok"]
        assert llm.calls == 3
        await start(1)  # It may run again once it has finished.

    asyncio.run(scenario())


@pytest.mark.parametrize("error", [errors.rate_limited(), errors.timed_out(), errors.service_busy()], ids=lambda e: e.code)
def test_a_failed_run_reports_its_own_error(lab, error):
    session = uuid4()
    assert lab(RUN_URL, run_body(1, session=session), {"items": [item()]}).status_code == 200
    failed = lab(RUN_URL, run_body(2, session=session), error)
    assert failed.status_code == error.status_code and failed.json() == error.to_body()
    assert lab(RUN_URL, run_body(2, session=session), {"items": [item()]}).status_code == 200


@pytest.mark.parametrize("bad", ["not json", {"items": None}, {"other": []}])
def test_malformed_output_is_retried_once(lab, bad):
    response = lab(RUN_URL, run_body(), bad, {"items": [item()]})
    assert response.status_code == 200 and len(response.llm.calls) == 2


def test_a_run_without_usable_items_is_a_failure(lab):
    assert lab(RUN_URL, run_body(), {"items": []}).status_code == 502
    assert lab(RUN_URL, run_body(), {"items": [{"title": "x"}]}).json()["error"]["code"] == "invalid_ai_output"


@pytest.mark.parametrize("change", [{"run_number": 4}, {"session_id": "abc"}, {"request": "short"}])
def test_invalid_run_requests(lab, change):
    response = lab(RUN_URL, {**run_body(), **change})
    assert response.status_code == 422 and response.llm.calls == []


def test_contact_details_are_hidden_from_the_ai(lab):
    message = BAKERY + " Call 98765 43210 or write to asha@example.com."
    reply = {"items": [item("Contact", "Reply to [email-1]", "other_constraint", "explicit", "write to [email-1]")]}
    response = lab(RUN_URL, run_body(message=message), reply)
    assert "asha@example.com" not in response.llm.prompts[0] and "43210" not in response.llm.prompts[0]
    assert response.json()["items"][0]["source_text"] == "write to asha@example.com"


# Evidence


def only_item(lab, **changes):
    run = lab(RUN_URL, run_body(), {"items": [item(**changes)]}).json()
    return run["items"][0], run["warnings"]


def test_explicit_needs_a_real_quote(lab):
    entry, warnings = only_item(lab, kind="explicit", quote="customers pay online")
    assert entry["interpretation_type"] == "inferred" and entry["source_text"] is None
    assert warnings[0]["code"] == "evidence_not_found"


@pytest.mark.parametrize("text", ["Order on WhatsApp", "Pay by card in a checkout", "Customers sign in first", "Budget of 25k rupees", "Done in 14 days"])
def test_explicit_may_not_add_details(lab, text):
    entry, warnings = only_item(lab, description=text, kind="explicit")
    assert entry["interpretation_type"] == "inferred"
    assert warnings[0]["code"] == "unsupported_detail"


def test_a_guess_may_be_specific_but_loses_a_false_quote(lab):
    entry, warnings = only_item(lab, description="Order on WhatsApp", quote="by WhatsApp")
    assert (entry["description"], entry["interpretation_type"], entry["source_text"], warnings) == ("Order on WhatsApp", "inferred", None, [])


@pytest.mark.parametrize("category", ["ambiguous_requirement", "missing_information"])
def test_open_categories_are_never_requirements(lab, category):
    entry, _ = only_item(lab, category=category, kind="explicit")
    assert entry["interpretation_type"] == "unresolved"


def test_quotes_are_copied_from_the_message(lab):
    entry, _ = only_item(lab, description="Three pages", category="page", kind="explicit", quote="home,  MENU and contact page")
    assert entry["interpretation_type"] == "inferred" or entry["source_text"] == "Home, menu and contact page"
    assert entry["source_text"] == "Home, menu and contact page"


# The status of a decision


@pytest.mark.parametrize(
    ("meanings", "certain", "supported", "expected"),
    [
        (["a", "a", "a"], True, True, ("agree", None)),
        (["a", "a", "a"], True, False, ("same_guess", None)),
        (["a", "a", "b"], True, False, ("partially_agree", None)),
        (["a", "b", "c"], True, False, ("disagree", None)),
        (["a", "b", None], True, False, ("disagree", None)),
        (["a", "b", "open"], True, True, ("disagree", None)),
        # A silent run is not agreement.
        (["a", "a", None], True, True, ("partially_agree", None)),
        (["a", "a", "open"], True, True, ("partially_agree", None)),
        (["a", None, None], True, True, ("cannot_determine", "only_one_run")),
        (["a", "open", None], True, True, ("cannot_determine", "left_open")),
        (["open", "open", "open"], True, True, ("cannot_determine", "left_open")),
        (["a", "a", "a"], False, True, ("cannot_determine", "uncertain_match")),
        (["a", "b", "c"], False, False, ("cannot_determine", "uncertain_match")),
    ],
)
def test_status_rules(meanings, certain, supported, expected):
    assert judge(meanings, certain=certain, supported=supported) == expected


def test_a_shared_feature_the_client_never_mentioned_is_a_shared_guess(lab):
    """The AI claims everywhere that the client said it. The code does not believe it."""
    entry = item("Online payment", "Customers pay online by card", "feature", "explicit", "order cakes")
    result = compare(lab, entry, entry, entry, decision={**members("aaa"), "stated_by_client": True})
    decision = result["decisions"][0]
    assert decision["status"] == "same_guess"
    assert "do not settle it" in decision["explanation"]
    assert result["score"]["agree"] == 0 and result["score"]["same_guess"] == 1


def test_agreement_needs_support_from_runs_and_comparison(lab):
    explicit = item("Photos", "The client sends photos", "client_responsibility", "explicit", "I'll send photos")
    inferred = {**explicit, "interpretation_type": "inferred"}
    assert compare(lab, explicit, explicit, explicit, decision={**members("aaa"), "stated_by_client": True})["decisions"][0]["status"] == "agree"
    assert compare(lab, explicit, explicit, explicit, decision=members("aaa"))["decisions"][0]["status"] == "same_guess"
    assert compare(lab, explicit, explicit, inferred, decision={**members("aaa"), "stated_by_client": True})["decisions"][0]["status"] == "same_guess"


def test_different_words_with_the_same_meaning_agree(lab):
    result = compare(lab, item(description="Online order form"), item(description="A form on the website"), item(description="Customers fill in a form"), decision=members("aaa"))
    assert result["decisions"][0]["status"] == "same_guess"
    assert result["decisions"][0]["positions"][0]["same_as"] == [2, 3]


def test_the_same_words_are_never_a_disagreement(lab):
    result = compare(lab, item(description="An order form."), item(description="an order form"), item(description="An order form"), decision=members("abc"))
    assert result["decisions"][0]["status"] == "same_guess"


@pytest.mark.parametrize(
    ("category", "first", "second"),
    [
        ("workflow", "Customers use an order form", "Customers order on WhatsApp"),
        ("workflow", "Customers order by phone call", "Customers send an email"),
        ("budget", "25000 rupees", "25000 US dollars"),
        ("deadline", "In 3 days", "In 14 days"),
    ],
)
def test_clearly_different_texts_are_not_counted_as_agreement(lab, category, first, second):
    a, b = item(description=first, category=category), item(description=second, category=category)
    result = compare(lab, a, b, a, decision=members("aaa"))
    assert result["decisions"][0]["status"] == "cannot_determine"
    assert result["decisions"][0]["doubt"] == "uncertain_match"
    assert all(position["same_as"] == [] for position in result["decisions"][0]["positions"])
    assert result["score"]["comparable"] == 0


def test_unknown_and_repeated_ids_are_ignored(lab):
    decision = {"members": [{"item_id": "run-1-1", "meaning": "a"}, {"item_id": "run-1-1", "meaning": "b"}, {"item_id": "run-9-9", "meaning": "a"}]}
    result = compare(lab, item(description="A form"), item(description="WhatsApp"), item(description="Checkout"), decision=decision)
    assert [d["status"] for d in result["decisions"]] == ["cannot_determine"] * 3
    texts = [text for d in result["decisions"] for p in d["positions"] for text in p["descriptions"]]
    assert sorted(texts) == ["A form", "Checkout", "WhatsApp"]


def test_an_empty_comparison_does_not_become_agreement(lab):
    runs = make_runs(lab, BAKERY, [{"items": [item(description=text)]} for text in ("A form", "WhatsApp", "Checkout")])
    result = lab(COMPARE_URL, {"request": BAKERY, "runs": runs}, {"decisions": []}).json()
    assert result["score"]["consistent"] == 0 and result["score"]["cannot_determine"] == 3


def test_pages_count_once(lab):
    result, _ = compare_case(lab, BY_NAME["travel_blog"])
    pages = next(d for d in result["decisions"] if d["title"] == "Pages")
    assert pages["positions"][0]["descriptions"] == ["Home", "Blog"]
    assert result["score"]["agree"] == 2


def test_disagreements_come_first_and_explain_themselves(lab):
    result, _ = compare_case(lab, BY_NAME["bakery"])
    first = result["decisions"][0]
    assert (first["title"], first["status"]) == ("Cake ordering method", "disagree")
    assert [p["descriptions"][0] for p in first["positions"]] == [
        "Customers fill in an order form", "Customers message the bakery on WhatsApp", "Customers pay in an online checkout"]
    assert first["explanation"] == "Reading 1, Reading 2 and Reading 3 mean different things."
    assert first["evidence"] == ["order cakes"]
    assert result["score"] == {"agree": 2, "same_guess": 0, "partially_agree": 1, "disagree": 1, "cannot_determine": 0, "comparable": 4, "consistent": 2}


def test_identical_outputs_are_reported(lab):
    same = item(description="A form")
    assert compare(lab, same, same, item(description="WhatsApp"), decision=members("aab"))["identical_runs"] is True
    assert compare(lab, same, item(description="Forms"), item(description="WhatsApp"), decision=members("aab"))["identical_runs"] is False


@pytest.mark.parametrize("question", [None, "", "Tell me more", "Which API should the backend use?"])
def test_a_poor_question_is_replaced(lab, question):
    result = compare(lab, item(), item(description="WhatsApp"), item(description="Checkout"), decision={**members("abc"), "question": question})
    assert result["decisions"][0]["question"] == "Could you tell us more about this: Cake ordering?"


# What may be compared


def valid_runs(lab):
    return make_runs(lab, BAKERY, [{"items": [item(description=text)]} for text in ("A form", "WhatsApp", "Checkout")])


@pytest.mark.parametrize(
    "spoil",
    [
        lambda runs: runs.pop(),
        lambda runs: runs[1].update(run_number=1),
        lambda runs: runs[1].update(run_id=runs[0]["run_id"]),
        lambda runs: runs[1]["settings"].update(model="another-model"),
        lambda runs: runs[1]["settings"].update(prompt_version="old"),
        lambda runs: runs[1]["settings"].update(request_hash="other"),
        lambda runs: runs[1]["items"][0].update(source_text="never written"),
        lambda runs: runs[1]["items"][0].update(interpretation_type="explicit", source_text=None),
        lambda runs: runs[1]["items"][0].update(id="run-3-1"),
        lambda runs: runs[1].update(items=[]),
    ],
)
def test_unequal_or_changed_runs_are_refused(lab, spoil):
    runs = valid_runs(lab)
    spoil(runs)
    response = lab(COMPARE_URL, {"request": BAKERY, "runs": runs})
    assert response.status_code == 422 and response.llm.calls == []


def test_a_failed_comparison_can_be_repeated_with_the_same_runs(lab):
    runs = valid_runs(lab)
    before = copy.deepcopy(runs)
    assert lab(COMPARE_URL, {"request": BAKERY, "runs": runs}, errors.service_busy()).status_code == 503
    assert runs == before
    assert lab(COMPARE_URL, {"request": BAKERY, "runs": runs}, {"decisions": []}).status_code == 200


def test_every_category_is_explained_to_the_ai():
    assert all(aspect.value in service.SYSTEM_PROMPT for aspect in Aspect)
