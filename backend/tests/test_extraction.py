import pytest

from app.schemas.requirements import SECTION_CATEGORIES
from tests.conftest import item
from tests.replies import REPLIES
from tests.samples import BAKERY, SAMPLES


def all_items(body: dict) -> list[dict]:
    return [entry for section in SECTION_CATEGORIES for entry in body[section]]


@pytest.mark.parametrize("name", SAMPLES)
def test_every_sample_is_grounded(call_api, name):
    response = call_api(SAMPLES[name], {"items": REPLIES[name]})
    assert response.status_code == 200
    items = all_items(response.json())
    assert items
    assert all(entry["source_text"] in SAMPLES[name] for entry in items)
    assert len({entry["id"] for entry in items}) == len(items)


def test_bakery_example(call_api):
    body = call_api(BAKERY, {"items": REPLIES["bakery"]}).json()

    def names(section):
        return [entry["requirement"] for entry in body[section]]

    assert names("project_overview") == ["Website", "Bakery"]
    assert names("pages_and_components") == ["Home page", "Menu page", "Contact page"]
    assert names("functional_requirements") == ["People can order cakes"]
    assert names("non_functional_requirements") == ["Modern website"]
    assert names("project_constraints") == ["ASAP", "Budget of 25k", "Client will send photos"]
    assert body["deliverables"] == []
    assert body["extraction_warnings"] == []


@pytest.mark.parametrize(("name", "category"), [("short_and_vague", "page"), ("missing_budget", "budget")])
def test_invented_evidence_is_removed(call_api, name, category):
    body = call_api(SAMPLES[name], {"items": REPLIES[name]}).json()
    invented = [entry for entry in all_items(body) if entry["requirement"] in ("Home page", "Low budget")]
    assert invented == []
    assert [warning["code"] for warning in body["extraction_warnings"]] == ["evidence_not_found"]


def test_conflicting_statements_are_both_kept(call_api):
    body = call_api(SAMPLES["conflicting"], {"items": REPLIES["conflicting"]}).json()
    assert len(body["functional_requirements"]) == 2
    assert len(body["project_constraints"]) == 2


@pytest.mark.parametrize(
    ("category", "requirement"),
    [
        ("payment_or_ordering", "Online payment for cakes"),
        ("payment_or_ordering", "Checkout for cake orders"),
        ("integration", "WhatsApp ordering"),
        ("authentication", "Customer accounts"),
        ("authentication", "Customers log in to order"),
        ("module", "Admin panel for orders"),
    ],
)
def test_assumed_features_are_removed(call_api, category, requirement):
    reply = {"items": [item(category, requirement, "order cakes")]}
    body = call_api(BAKERY, reply).json()
    assert all_items(body) == []
    assert body["extraction_warnings"][0]["code"] == "unsupported_detail"


@pytest.mark.parametrize(
    ("category", "requirement", "source"),
    [
        ("budget", "\u20b925,000", "Budget 25k"),
        ("budget", "25k INR", "Budget 25k"),
        ("budget", "$25k", "Budget 25k"),
        ("deadline", "By 5 January 2027", "ASAP"),
    ],
)
def test_added_figures_and_currency_fall_back_to_client_words(call_api, category, requirement, source):
    body = call_api(BAKERY, {"items": [item(category, requirement, source)]}).json()
    assert body["project_constraints"][0]["requirement"] == source


def test_source_is_copied_from_the_message(call_api):
    message = "Please build it for my  Bakery.\nI\u2019ll send photos next week."
    reply = {"items": [item("asset_responsibility", "Client sends photos", "i'll send Photos")]}
    entry = call_api(message, reply).json()["project_constraints"][0]
    assert entry["source_text"] == "I\u2019ll send photos"


def test_interpreted_items_keep_their_mark_and_note(call_api):
    body = call_api(SAMPLES["unusual"], {"items": REPLIES["unusual"]}).json()
    blog = body["pages_and_components"][0]
    assert blog["extraction_type"] == "interpreted"
    assert blog["notes"] == "The client is not sure."


def test_duplicates_are_merged(call_api):
    reply = {"items": [item("page", "Menu", "menu"), item("page", "menu", "menu")]}
    assert len(call_api(BAKERY, reply).json()["pages_and_components"]) == 1


def test_incomplete_items_are_skipped_and_reported(call_api):
    reply = {"items": [item("page", "Menu", "menu"), {"requirement": "Home"}, item("made_up", "X", "menu"), "text"]}
    body = call_api(BAKERY, reply).json()
    assert len(all_items(body)) == 1
    assert body["extraction_warnings"][0]["message"].startswith("3 items were left out")


def test_missing_notes_are_allowed(call_api):
    entry = item("page", "Menu", "menu")
    del entry["notes"]
    assert call_api(BAKERY, {"items": [entry]}).json()["pages_and_components"][0]["notes"] is None


def test_empty_result_is_reported(call_api):
    body = call_api("Hello there, how are you doing today?", {"items": []}).json()
    assert body["extraction_warnings"][0]["code"] == "nothing_found"


def test_contact_details_never_reach_the_ai(call_api):
    message = "Website for my shop. Email asha.k@example.com or call +91 98765 43210. Budget 25000-30000."
    reply = {"items": [item("other_constraint", "Contact by [email-1]", "Email [email-1] or call [phone-1]")]}
    response = call_api(message, reply)
    prompt = response.llm.prompts[0]
    assert "asha.k" not in prompt and "98765" not in prompt
    assert "25000-30000" in prompt
    entry = response.json()["project_constraints"][0]
    assert entry["source_text"] == "Email asha.k@example.com or call +91 98765 43210"
    assert entry["source_text"] in message
