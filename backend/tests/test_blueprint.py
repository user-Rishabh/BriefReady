"""Tests for Phase 6 Visual Blueprint & Visual Previews."""

import pytest
from fastapi.testclient import TestClient

from app.api.routes.analysis import get_llm_service
from app.main import app
from tests.blueprint_cases import BLUEPRINT_CASES, reviewed
from tests.conftest import FakeLLM

client = TestClient(app)


@pytest.mark.parametrize("case", BLUEPRINT_CASES, ids=[c["name"] for c in BLUEPRINT_CASES])
def test_blueprint_cases(case: dict):
    response = client.post(
        "/api/blueprint/generate",
        json={
            "request": case["request"],
            "project_name": case["name"],
            "items": case["items"],
            "collisions": case["collisions"],
        },
    )
    assert response.status_code == 200, response.text
    data = response.json()

    assert data["project_category"] == case["expected_category"]
    assert data["summary"]["collision_count"] == len(case["collisions"])

    # Confirmed items must retain valid provenance; unclear/missing must never be promoted.
    by_id = {el["id"]: el for el in data["elements"]}
    for item in case["items"]:
        if item["id"] in by_id:
            el = by_id[item["id"]]
            assert el["status"] == item["classification"]
            if el["status"] == "confirmed":
                assert el["provenance"] in ("client_confirmed", "user_approved")
                assert el["source_text"] == item["source_text"]


def test_bakery_case_creates_holes_for_unspecified_pages_and_keeps_ordering_unclear():
    bakery = next(c for c in BLUEPRINT_CASES if c["name"] == "bakery_website")
    response = client.post(
        "/api/blueprint/generate",
        json={
            "request": bakery["request"],
            "project_name": "Sweet Crust Bakery",
            "items": bakery["items"],
            "collisions": [],
        },
    )
    assert response.status_code == 200
    data = response.json()

    page_titles = {c["title"] for c in data["containers"] if c["kind"] == "page"}
    assert {"Home page", "Menu page", "Contact page"} <= page_titles

    # Confirmed pages without content get visible missing placeholders rather than fabricated content.
    holes = [el for el in data["elements"] if el["kind"] == "placeholder"]
    assert len(holes) >= 3
    assert all(hole["status"] == "missing" for hole in holes)

    # Cake ordering remains unclear.
    ordering = next(el for el in data["elements"] if el["id"] == "r6")
    assert ordering["status"] == "unclear"


def test_phase5_collisions_remain_unresolved_and_attach_to_matching_elements():
    yoga = next(c for c in BLUEPRINT_CASES if c["name"] == "phase5_collisions_present")
    response = client.post(
        "/api/blueprint/generate",
        json={
            "request": yoga["request"],
            "project_name": "Yoga Studio",
            "items": yoga["items"],
            "collisions": yoga["collisions"],
        },
    )
    assert response.status_code == 200
    data = response.json()

    assert len(data["collisions"]) == 1
    booking = next(el for el in data["elements"] if el["id"] == "yg3")
    assert "decision-1" in booking["collision_ids"]
    assert booking["status"] == "unclear"


def test_blueprint_refresh_endpoint_is_deterministic():
    bakery = next(c for c in BLUEPRINT_CASES if c["name"] == "bakery_website")
    res = client.post(
        "/api/blueprint/refresh",
        json={
            "request": bakery["request"],
            "project_name": "Sweet Crust Bakery",
            "items": bakery["items"],
            "collisions": [],
        },
    )
    assert res.status_code == 200
    assert res.json()["project_category"] == "business_website"


def test_blueprint_rejects_fabricated_quote():
    res = client.post(
        "/api/blueprint/generate",
        json={
            "request": "Need a bakery website.",
            "project_name": "Bakery",
            "items": [reviewed("x1", "Online payment", "payment_or_ordering", "confirmed", source_text="Stripe checkout")],
            "collisions": [],
        },
    )
    assert res.status_code == 422


def test_alternatives_for_ordering_returns_three_illustrative_previews_and_comparison():
    res = client.post(
        "/api/blueprint/alternatives",
        json={
            "request": "People should be able to order cakes.",
            "element_id": "r6",
            "title": "Cake ordering",
            "description": "People should be able to order cakes.",
            "category": "payment_or_ordering",
            "source_text": "order cakes",
            "project_category": "business_website",
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["source"] == "template"
    assert len(data["alternatives"]) == 3
    for alt in data["alternatives"]:
        assert alt["proposal_label"] == "Illustrative proposal — not confirmed"
        assert alt["is_functional"] is False
        assert alt["provenance"] == "ai_suggested"
    assert len(data["comparison"]) >= 3


def test_ai_alternatives_strip_speculative_cost_and_time():
    fake = FakeLLM(
        {
            "alternatives": [
                {
                    "id": "ai-1",
                    "title": "Option A",
                    "summary": "Costs $500 and takes 2 weeks.",
                    "blocks": [{"heading": "Preview", "items": ["Item 1"]}],
                    "undecided_details": ["Budget beyond $500"],
                },
                {
                    "id": "ai-2",
                    "title": "Option B",
                    "summary": "Simple manual flow.",
                    "blocks": [{"heading": "Preview", "items": ["Item 2"]}],
                    "undecided_details": ["Owner"],
                },
            ],
            "comparison": [{"dimension": "Setup", "values": {"ai-1": "Custom", "ai-2": "Simple"}}],
        }
    )
    app.dependency_overrides[get_llm_service] = lambda: fake
    try:
        res = client.post(
            "/api/blueprint/alternatives",
            json={
                "request": "Need custom workflow sync.",
                "element_id": "w1",
                "title": "Custom workflow sync",
                "description": "Sync records automatically.",
                "category": "workflow",
                "source_text": "custom workflow sync",
                "project_category": "web_app",
                "use_ai": True,
            },
        )
        assert res.status_code == 200
        data = res.json()
        assert data["source"] == "ai"
        assert "$500" not in data["alternatives"][0]["summary"]
        assert "2 weeks" not in data["alternatives"][0]["summary"]
        assert data["alternatives"][0]["is_functional"] is False
        assert data["alternatives"][0]["proposal_label"] == "Illustrative proposal — not confirmed"
    finally:
        app.dependency_overrides.clear()
