import pytest
from fastapi.testclient import TestClient

from app.api.routes.analysis import get_llm_service
from app.core import errors
from app.main import app
from app.schemas.classification import NOT_MENTIONED
from tests.classification_cases import CASES
from tests.conftest import FakeLLM

BY_NAME = {case.name: case for case in CASES}
BAKERY = BY_NAME["bakery_sample"]
AGREED = {"scope", "exclusions", "client_responsibilities", "developer_responsibilities"}
WARN_WORDS = ("payment", "whatsapp", "login", "account", "admin", "\u20b9", "guarantee")


def reviewed(case, **changes):
    """The case's points as they look after a correct review. changes maps an id to new values."""
    items = []
    for number, (category, requirement, source, label) in enumerate(case.points, start=1):
        classification = "unclear" if label == "U" else "confirmed"
        items.append(
            {
                "id": f"req-{number}",
                "title": requirement,
                "description": requirement,
                "category": category,
                "classification": classification,
                "ai_classification": classification,
                "source_text": source,
                "reason": "It is not specific." if label == "U" else "The client says so.",
                "question": f"Could you explain point {number}?" if label == "U" else None,
                "options": [],
                "edited_by_user": False,
            }
        )
    for area in sorted(case.must_miss):
        items.append(
            {
                "id": f"missing-{area}",
                "title": f"About {area}",
                "description": NOT_MENTIONED,
                "category": area,
                "classification": "missing",
                "ai_classification": "missing",
                "source_text": None,
                "reason": "It changes the work.",
                "question": f"What about {area}?",
                "options": [],
                "edited_by_user": False,
            }
        )
    for item in items:
        item.update(changes.get(item["id"].replace("-", "_"), {}))
    return items


def generate(message, items, name=""):
    body = {"request": message, "project_name": name, "items": items}
    return TestClient(app).post("/api/brief/generate", json=body)


def by_section(body, section):
    return [entry for entry in body["entries"] if entry["section"] == section]


def texts(body, section):
    return [entry["text"] for entry in by_section(body, section)]


@pytest.mark.parametrize("case", CASES, ids=lambda case: case.name)
def test_brief_keeps_uncertainty(case):
    items = reviewed(case)
    body = generate(case.message, items).json()
    confirmed = {item["id"] for item in items if item["classification"] == "confirmed"}
    open_ids = {item["id"] for item in items} - confirmed

    agreed = [entry for entry in body["entries"] if entry["section"] in AGREED or entry["status"] == "confirmed"]
    assert {entry["id"] for entry in agreed} == confirmed
    assert all(entry["source_text"] and entry["source_text"] in case.message for entry in agreed)
    assert {entry["id"] for entry in by_section(body, "unresolved")} == open_ids
    for entry in by_section(body, "unresolved"):
        assert entry["status"] in ("to_be_confirmed", "not_specified")
        assert entry["reason"] and entry["question"]

    scope = {entry["id"] for entry in by_section(body, "scope")}
    assert {deliverable["entry_id"] for deliverable in body["deliverables"]} <= scope
    assert {waiting["entry_id"] for waiting in body["waiting_deliverables"]} <= open_ids
    assert {question["entry_id"] for question in body["questions"]} == open_ids

    # Every line comes from a point that was sent in.
    known = {item["title"] for item in items}
    assert {entry["text"] for entry in body["entries"]} <= known


@pytest.mark.parametrize("case", CASES, ids=lambda case: case.name)
def test_messages_add_nothing(case):
    items = reviewed(case)
    body = generate(case.message, items).json()
    given = " ".join([item["title"] + (item["question"] or "") for item in items]).lower()
    for message in body["messages"].values():
        assert not [word for word in WARN_WORDS if word in message.lower() and word not in given]
        for item in items:
            if item["classification"] != "confirmed":
                assert f"- {item['title']}" not in message
    detailed = body["messages"]["detailed"]
    assert all(question["question"] in detailed for question in body["questions"])


def test_bakery_brief():
    body = generate(BAKERY.message, reviewed(BAKERY), "Sweet Bakery").json()
    assert body["title"] == "Sweet Bakery"
    assert texts(body, "scope") == ["Home page", "Menu page", "Contact page"]
    assert texts(body, "client_responsibilities") == ["Client will send photos"]
    assert texts(body, "developer_responsibilities") == []
    assert texts(body, "undecided_responsibilities") == ["About content_responsibility"]
    assert {(entry["text"], entry["status"]) for entry in by_section(body, "constraints")} == {
        ("Modern website", "to_be_confirmed"),
        ("ASAP", "to_be_confirmed"),
        ("Budget 25k", "to_be_confirmed"),
    }
    assert len(body["deliverables"]) == 3
    assert [waiting["text"] for waiting in body["waiting_deliverables"]] == ["People can order cakes"]
    priorities = {question["entry_id"]: question["priority"] for question in body["questions"]}
    assert priorities == {
        "req-7": "high", "req-8": "high", "req-9": "high", "missing-content_responsibility": "medium", "req-6": "low",
    }  # fmt: skip
    assert all(question["priority_reason"] for question in body["questions"])


def test_the_reviewed_values_are_used():
    items = reviewed(
        BAKERY,
        req_8={"classification": "confirmed", "description": "Orders by order form", "edited_by_user": True, "question": None},
        req_2={"classification": "unclear", "edited_by_user": True, "question": "Do you want a home page?"},
    )
    body = generate(BAKERY.message, items).json()
    assert texts(body, "scope") == ["Menu page", "Contact page", "Orders by order form"]
    order = next(entry for entry in body["entries"] if entry["id"] == "req-8")
    assert order["confirmed_by_user"] and order["ai_classification"] == "unclear"
    assert "Home page" in texts(body, "unresolved")
    assert body["waiting_deliverables"][0]["text"] == "Home page"


def test_a_gap_closed_by_the_user_needs_wording():
    key = "missing_content_responsibility"
    vague = {"classification": "confirmed", "edited_by_user": True}
    body = generate(BAKERY.message, reviewed(BAKERY, **{key: vague})).json()
    entry = next(entry for entry in by_section(body, "unresolved") if entry["category"] == "content_responsibility")
    assert "does not say what was agreed" in entry["reason"]

    clear = vague | {"description": "The client will write the text", "question": None}
    body = generate(BAKERY.message, reviewed(BAKERY, **{key: clear})).json()
    entry = next(entry for entry in body["entries"] if entry["category"] == "content_responsibility")
    assert entry["section"] == "client_responsibilities"
    assert entry["confirmed_by_user"] and entry["source_text"] is None


@pytest.mark.parametrize(
    ("source", "section"),
    [
        ("I'll write the text", "client_responsibilities"),
        ("My sister will write the text", "client_responsibilities"),
        ("Our team can provide the text", "client_responsibilities"),
        ("You will write the text", "developer_responsibilities"),
        ("the text written by you", "developer_responsibilities"),
        ("The text will be ready", "undecided_responsibilities"),
        ("We will write some text and you will write the rest", "undecided_responsibilities"),
    ],
)
def test_responsibilities_need_support(source, section):
    item = reviewed(BAKERY)[0] | {
        "category": "content_responsibility", "title": "Text", "description": "Text", "source_text": source,
    }  # fmt: skip
    body = generate(f"Website please. {source}.", [item]).json()
    assert body["entries"][0]["section"] == section


def test_refused_features_are_exclusions():
    case = BY_NAME["explicit_payment"]
    body = generate(case.message, reviewed(case)).json()
    assert texts(body, "exclusions") == ["No cash on delivery"]
    assert len(body["deliverables"]) == 1


@pytest.mark.parametrize(
    "change",
    [
        {"source_text": "online payment"},
        {"source_text": " "},
        {"source_text": None},
        {"ai_classification": "unclear"},
        {"classification": "missing"},
        {"classification": "agreed"},
    ],
)
def test_unsupported_points_are_rejected(change):
    response = generate(BAKERY.message, reviewed(BAKERY, req_2=change))
    assert response.status_code == 422
    assert "entries" not in response.json()


def test_repeated_questions_are_asked_once():
    same = {"question": "What do you mean?"}
    body = generate(BAKERY.message, reviewed(BAKERY, req_7=same, req_8=same)).json()
    assert [question["question"] for question in body["questions"]].count("What do you mean?") == 1


def test_empty_review():
    body = generate("Hello, can you help me with something?", []).json()
    assert body["title"] == "Untitled project"
    assert body["entries"] == body["deliverables"] == body["questions"] == []


# Client message

QUESTIONS = [
    {"question": "How should customers place cake orders?", "options": ["Order form", "WhatsApp", "Something else"]},
    {"question": "What date would you like it finished by?", "options": []},
]
GOOD = (
    "Hello! Thank you for telling me about your project. I have noted the Home page and Menu page.\n\n"
    "1. How should customers place their cake orders? It could be an order form, WhatsApp or something else.\n"
    "2. What date would you like it finished by?\n\nAfter that I can prepare the scope."
)


def ask_message(*replies, **body):
    llm = FakeLLM(*replies)
    app.dependency_overrides[get_llm_service] = lambda: llm
    try:
        payload = {"understood": ["Home page", "Menu page"], "questions": QUESTIONS, "length": "concise"} | body
        response = TestClient(app).post("/api/brief/message", json=payload)
    finally:
        app.dependency_overrides.clear()
    return response, llm


def test_standard_message_uses_no_ai():
    response, llm = ask_message()
    body = response.json()
    assert body["source"] == "standard" and llm.prompts == []
    assert "Home page; Menu page." in body["message"]
    assert "1. How should customers place cake orders? For example: order form, WhatsApp or something else." in body["message"]


def test_concise_message_is_shorter():
    questions = [{"question": f"Question number {n}?"} for n in range(9)]
    points = [f"Point {n}" for n in range(9)]
    short = ask_message(understood=points, questions=questions)[0].json()["message"]
    long = ask_message(understood=points, questions=questions, length="detailed")[0].json()["message"]
    assert short.count("?") == 6 and long.count("?") == 10
    assert "and 3 more points" in short and "- Point 8" in long


def test_message_without_questions():
    message = ask_message(questions=[])[0].json()["message"]
    assert "Could you check that this is right" in message


def test_good_rewording_is_used():
    body = ask_message({"message": GOOD}, reword=True)[0].json()
    assert body == {"message": GOOD, "source": "ai", "notice": None}


@pytest.mark.parametrize(
    ("message", "problem"),
    [
        (GOOD + " It will be ready soon.", "promise"),
        (GOOD + " I will start tomorrow.", "promise"),
        (GOOD + " The price is 500.", "number"),
        (GOOD + " You can pay online.", "payment"),
        (GOOD + " Customers can log in too.", "user accounts"),
        (GOOD + " See https://example.com", "link"),
        (GOOD + " Regards, [Your name]", "placeholder"),
        (GOOD.replace("2. What date would you like it finished by?\n", ""), "left out a question"),
        (GOOD.replace("What date would you like it finished by?", "Is that okay?"), "meaning of a question"),
    ],
)
def test_unsafe_rewording_is_refused(message, problem):
    body = ask_message({"message": message}, reword=True)[0].json()
    assert body["source"] == "standard"
    assert problem in body["notice"]
    assert message != body["message"]


def test_rewording_failures():
    assert ask_message("bad", '{"message": ""}', reword=True)[0].status_code == 502
    assert ask_message(errors.service_busy(), reword=True)[0].status_code == 503


def test_contact_details_are_hidden_when_rewording():
    _, llm = ask_message({"message": GOOD}, reword=True, understood=["Email asha@example.com"])
    assert "asha@" not in llm.prompts[0]


@pytest.mark.parametrize(
    ("point", "expected"),
    [
        ("Client will send photos", "You will send photos"),
        ("The client provides the logo", "You provide the logo"),
        ("Client area with orders", "Client area with orders"),
        ("Clients can book online", "Clients can book online"),
    ],
)
def test_message_speaks_to_the_client(point, expected):
    message = ask_message(understood=[point], length="detailed")[0].json()["message"]
    assert f"- {expected}\n" in message


@pytest.mark.parametrize(
    ("options", "ending"),
    [
        (["Indian rupees", "US dollars", "Something else"], "For example: Indian rupees, US dollars or something else."),
        (["An order form", "WhatsApp"], "For example: an order form or WhatsApp."),
        (["I will", "You will", "Something else"], "Which one?\n"),
        (["Only one"], "Which one?\n"),
    ],
)
def test_options_read_naturally_in_a_message(options, ending):
    message = ask_message(questions=[{"question": "Which one?", "options": options}])[0].json()["message"]
    assert ending in message
