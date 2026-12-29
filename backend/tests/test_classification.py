import copy

import pytest
from fastapi.testclient import TestClient

from app.api.routes.analysis import get_llm_service
from app.core import errors
from app.main import app
from app.schemas.classification import CoverageArea
from tests.classification_cases import CASES, build_extraction, labels
from tests.conftest import FakeLLM

URL = "/api/analysis/classify"
BY_NAME = {case.name: case for case in CASES}
BAKERY = BY_NAME["bakery_sample"]


@pytest.fixture
def classify():
    def call(message, extraction, *replies):
        llm = FakeLLM(*replies)
        app.dependency_overrides[get_llm_service] = lambda: llm
        response = TestClient(app).post(URL, json={"request": message, "extraction": extraction})
        response.llm = llm
        return response

    yield call
    app.dependency_overrides.clear()


def point(id_, classification="confirmed", title="Title", reason="A reason.", question=None, options=(), confidence="high"):
    return {
        "id": id_,
        "classification": classification,
        "title": title,
        "reason": reason,
        "confidence": confidence,
        "question": question,
        "options": list(options),
    }


def gap(area, title=None, question="Who will do this?", options=()):
    return {
        "area": area,
        "title": title or f"About {area}",
        "reason": "It changes the work.",
        "confidence": "high",
        "question": question,
        "options": list(options),
    }


def careless_reply(case):
    """An AI that is sure of everything: all points confirmed, every possible gap suggested."""
    return {
        "points": [point(id_) for id_ in labels(case)],
        "missing": [gap(area.value) for area in CoverageArea],
    }


def ideal_reply(case):
    return {
        "points": [
            point(id_, "unclear", reason="Not specific.", question="Which one do you mean?")
            if label == "U"
            else point(id_, reason="The client says so.")
            for id_, label in labels(case).items()
        ],
        "missing": [gap(area) for area in sorted(case.must_miss)],
    }


def placed(body):
    return {item["id"]: item["classification"] for key in ("confirmed", "unclear") for item in body[key]}


def check_shape(body, message):
    for key in ("confirmed", "unclear", "missing"):
        assert body["summary"][key] == len(body[key])
        for item in body[key]:
            assert item["classification"] == key
            if key == "missing":
                assert item["source_text"] is None
            else:
                assert item["source_text"] in message
            assert item["clarification_needed"] == (key != "confirmed") == (item["question"] is not None)
            assert item["reason"]


def test_dataset_is_sound():
    assert len(CASES) >= 20
    assert len(BY_NAME) == len(CASES)
    for case in CASES:
        assert len(case.message) >= 20
        assert all(source in case.message for _, _, source, _ in case.points), case.name
        assert not case.must_miss & case.must_not_miss, case.name


@pytest.mark.parametrize("case", CASES, ids=lambda case: case.name)
def test_good_answers_pass_through(classify, case):
    """The rules must not overrule a correct answer."""
    body = classify(case.message, build_extraction(case), ideal_reply(case)).json()
    check_shape(body, case.message)
    for id_, label in labels(case).items():
        if label != "?":
            assert placed(body)[id_] == {"C": "confirmed", "U": "unclear"}[label], id_
    assert {item["category"] for item in body["missing"]} == case.must_miss
    assert body["summary"]["needs_review"] == 0


# Points where only the AI can see the ambiguity, because no fixed rule covers them.
NEEDS_AI_JUDGEMENT = {("incomplete_function", "req-2"), ("unclear_deliverables", "req-2")}


@pytest.mark.parametrize("case", CASES, ids=lambda case: case.name)
def test_rules_catch_a_careless_ai(classify, case):
    body = classify(case.message, build_extraction(case), careless_reply(case)).json()
    check_shape(body, case.message)
    result = placed(body)
    for id_, label in labels(case).items():
        if label == "U" and (case.name, id_) not in NEEDS_AI_JUDGEMENT:
            assert result[id_] == "unclear", id_
        if label == "C":
            assert result[id_] == "confirmed", id_
    assert all(item["needs_review"] and item["confidence"] == "low" for item in body["unclear"])
    assert len(body["missing"]) <= 6


# Areas that a rule removes because the client covered them or the project does not need them.
RULED_AREAS = {"deadline", "budget", "content_responsibility", "payment_method", "design", "pages", "delivery"}


@pytest.mark.parametrize("case", CASES, ids=lambda case: case.name)
def test_rules_remove_wrong_gaps(classify, case):
    for area in sorted(case.must_not_miss & RULED_AREAS):
        if (case.name, area) == ("unclear_deliverables", "pages"):
            continue  # Knowing that a logo has no pages takes judgement.
        reply = {"points": [point(id_) for id_ in labels(case)], "missing": [gap(area)]}
        body = classify(case.message, build_extraction(case), reply).json()
        assert body["missing"] == [], area
        assert "suggestion_removed" in {warning["code"] for warning in body["validation_warnings"]}


def test_points_the_ai_skips_need_review(classify):
    reply = {"points": [point("req-1"), {"id": "req-2"}, point("made-up")], "missing": []}
    body = classify(BAKERY.message, build_extraction(BAKERY), reply).json()
    assert [item["id"] for item in body["confirmed"]] == ["req-1"]
    assert body["summary"]["unclear"] == len(BAKERY.points) - 1
    assert all(item["needs_review"] for item in body["unclear"])
    assert "made-up" not in placed(body)


def test_changed_evidence_is_rejected(classify):
    extraction = build_extraction(BAKERY)
    extraction["pages_and_components"][0]["source_text"] = "online payment"
    body = classify(BAKERY.message, extraction, careless_reply(BAKERY)).json()
    assert "req-2" not in placed(body)
    assert body["validation_warnings"][0]["code"] == "evidence_not_found"


def test_interpretations_are_never_confirmed(classify):
    extraction = build_extraction(BAKERY)
    extraction["pages_and_components"][0]["extraction_type"] = "interpreted"
    body = classify(BAKERY.message, extraction, careless_reply(BAKERY)).json()
    assert placed(body)["req-2"] == "unclear"


@pytest.mark.parametrize("title", ["Online payment for cakes", "Admin dashboard", "WhatsApp orders", "Budget of \u20b925,000"])
def test_titles_cannot_add_details(classify, title):
    reply = {"points": [point("req-1", title=title)], "missing": []}
    body = classify(BAKERY.message, build_extraction(BAKERY), reply).json()
    assert body["confirmed"][0]["title"] == "Website"


def test_question_options_are_kept_and_left_open(classify):
    options = ["Order form on the website", "WhatsApp", "whatsapp ", "Online checkout"]
    reply = {
        "points": [point("req-8", "unclear", question="How should customers place orders?", options=options)],
        "missing": [],
    }
    body = classify(BAKERY.message, build_extraction(BAKERY), reply).json()
    item = next(item for item in body["unclear"] if item["id"] == "req-8")
    assert item["question"] == "How should customers place orders?"
    assert item["options"] == ["Order form on the website", "WhatsApp", "Online checkout", "Something else"]


@pytest.mark.parametrize(
    "question",
    [None, "", "Tell me the date", "When? And who?", "Do you need user authentication?", "Which CMS do you want?", "x" * 300 + "?"],
)
def test_poor_questions_are_replaced(classify, question):
    reply = {"points": [point("req-7", "unclear", question=question)], "missing": []}
    body = classify(BAKERY.message, build_extraction(BAKERY), reply).json()
    item = next(item for item in body["unclear"] if item["id"] == "req-7")
    assert item["question"] == "What date would you like the project to be finished by?"


def test_questions_are_listed_once_and_in_order(classify):
    body = classify(BAKERY.message, build_extraction(BAKERY), ideal_reply(BAKERY)).json()
    questions = [entry["question"] for entry in body["clarification_questions"]]
    assert len(questions) == len(set(questions))
    reply = {"points": [], "missing": [gap("content_responsibility", question="Who will write the text?")]}
    body = classify(BAKERY.message, build_extraction(BAKERY), reply).json()
    order = [entry["item_id"] for entry in body["clarification_questions"]]
    assert order.index("req-8") < order.index("req-7") < order.index("missing-1") < order.index("req-6")


def test_contact_details_are_hidden_from_the_ai(classify):
    message = "Website for my shop. Send updates to asha@example.com every Friday."
    extraction = build_extraction(BAKERY)
    for section in extraction:
        extraction[section] = []
    extraction["project_constraints"] = [
        {
            "id": "req-1",
            "requirement": "Updates to asha@example.com",
            "category": "other_constraint",
            "source_text": "Send updates to asha@example.com",
            "extraction_type": "explicit",
            "notes": None,
        }
    ]
    response = classify(message, extraction, {"points": [point("req-1", title="Updates to [email-1]")], "missing": []})
    assert "asha@" not in response.llm.prompts[0]
    assert response.json()["confirmed"][0]["title"] == "Updates to asha@example.com"


def test_no_points_still_finds_gaps(classify):
    extraction = {section: [] for section in build_extraction(BAKERY)}
    reply = {"points": [], "missing": [gap("functional_behaviour")]}
    body = classify("Hello, can you help me with something online?", extraction, reply).json()
    assert body["summary"] == {"confirmed": 0, "unclear": 0, "missing": 1, "needs_review": 0}


@pytest.mark.parametrize("bad", ["not json", "[]", '{"points": []}', '{"points": {}, "missing": []}'])
def test_malformed_output(classify, bad):
    assert classify(BAKERY.message, build_extraction(BAKERY), bad, ideal_reply(BAKERY)).status_code == 200
    response = classify(BAKERY.message, build_extraction(BAKERY), bad, bad)
    assert response.status_code == 502
    assert response.json()["error"]["code"] == "invalid_ai_output"


def test_timeout(classify):
    response = classify(BAKERY.message, build_extraction(BAKERY), errors.timed_out())
    assert response.status_code == 504


def test_invalid_input_is_rejected(classify):
    good = build_extraction(BAKERY)
    repeated = copy.deepcopy(good)
    repeated["pages_and_components"][1]["id"] = "req-2"
    crowded = copy.deepcopy(good)
    crowded["deliverables"] = [good["pages_and_components"][0] | {"id": f"x{n}", "category": "deliverable"} for n in range(130)]
    wrong_category = copy.deepcopy(good)
    wrong_category["deliverables"] = [good["pages_and_components"][0] | {"id": "x", "category": "nonsense"}]
    for message, extraction in [
        ("short", good),
        (BAKERY.message, None),
        (BAKERY.message, repeated),
        (BAKERY.message, crowded),
        (BAKERY.message, wrong_category),
    ]:
        response = classify(message, extraction)
        assert response.status_code == 422
        assert response.llm.prompts == []
