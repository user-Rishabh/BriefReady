import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, select, update
from sqlalchemy.orm import Session

from app.collaboration import api
from app.collaboration.db import database, links, meta
from app.main import app

DOC = {
    "version": 1,
    "id": "local-id",
    "name": "Bakery",
    "request": "SECRET",
    "review": [],
    "extraction": {},
    "classification": {},
    "brief": {"notes": "PRIVATE"},
    "lab": [{"decision": "DISAGREEMENT"}],
    "blueprint": {
        "userStates": {"x": {"proposal": {"alternativeId": "chosen"}, "notes": "HIDDEN"}},
        "alternativesByElement": {"x": {"alternatives": [{"id": "other", "blocks": ["UNSELECTED"]}]}},
    },
}
SCOPE = {
    "title": "Bakery",
    "overview": "Shop",
    "items": [
        {"id": "proposal-x", "kind": "proposal", "text": "Contact form"},
        {"id": "q", "kind": "question", "text": "What date?"},
    ],
}
HEADER = {"Origin": "http://127.0.0.1:3000", "x-briefready": "1"}


@pytest.fixture
def setup(tmp_path):
    engine = create_engine("sqlite:///" + str(tmp_path / "test.sqlite3"))
    meta.create_all(engine)

    def sessions():
        with Session(engine) as db:
            yield db

    app.dependency_overrides[database] = sessions
    api.limits.clear()
    owner = TestClient(app, headers=HEADER)
    register(owner)
    p = post(owner, "/projects", {"document": DOC})
    path = "/projects/" + p["id"]
    publish(owner, path, 0)
    yield owner, path, engine
    app.dependency_overrides.clear()
    engine.dispose()


def post(client, path, body, expected=200):
    r = client.post("/api/collab" + path, json=body)
    assert r.status_code == expected, r.text
    return r.json()


def register(client, name="owner"):
    post(client, "/register", {"email": name + "@example.org", "password": "long-passphrase!"})


def publish(c, path, rev):
    return post(c, path + "/publish", {"document": DOC, "scope": SCOPE, "revision": rev})


def share(c, path, rev=1, mode="read"):
    p = post(c, path + "/links", {"mode": mode, "revision": rev})
    guest = TestClient(app, headers=HEADER)
    auth = post(guest, "/exchange", {"token": p["token"]})
    guest.headers["Authorization"] = "Bearer " + auth["session"]
    return guest, p


def test_privacy_and_revocation(setup):
    c, path, engine = setup
    g, p = share(c, path)
    page = g.get("/api/collab/portal")
    assert page.status_code == 200
    for private in [
        "SECRET",
        "PRIVATE",
        "DISAGREEMENT",
        "HIDDEN",
        "UNSELECTED",
        "local-id",
        "digest",
        "proposal-x",
    ]:
        assert private not in page.text
    assert g.get("/api/collab" + path).status_code == 401
    with Session(engine) as db:
        assert db.scalar(select(links.c.digest)) != p["token"]
    post(g, "/portal/reply", {"action": "accept", "item": "proposal-x", "version": 1, "revision": 2}, 403)
    post(g, "/portal/approve", {"version": 1, "revision": 2}, 403)
    post(c, path + "/links/" + p["links"][0]["id"] + "/revoke", {"revision": 2})
    assert g.get("/api/collab/portal").status_code == 403
    post(g, "/exchange", {"token": p["token"]}, 403)


def test_expiry_and_owner_isolation(setup):
    c, path, engine = setup
    g, p = share(c, path)
    with engine.begin() as conn:
        conn.execute(update(links).values(expires=1))
    assert g.get("/api/collab/portal").status_code == 403
    post(g, "/exchange", {"token": p["token"]}, 403)
    register(g, "second")
    assert g.get("/api/collab" + path).status_code == 404
    post(g, path + "/links", {"revision": 2}, 404)
    assert (
        c.post(
            "/api/collab" + path + "/links", headers={"Origin": "https://bad.example"}, json={"revision": 2}
        ).status_code
        == 403
    )


@pytest.mark.parametrize("action", ["accept", "reject", "change", "clarify"])
def test_review_and_conflicts(setup, action):
    c, path, _ = setup
    g, _ = share(c, path, mode="respond")
    item = g.get("/api/collab/portal").json()["scope"]["items"][0]["id"]
    reply = {"action": action, "item": item, "version": 1, "revision": 2, "text": "Please add a date"}
    post(g, "/portal/reply", {**reply, "item": "unknown"}, 422)
    assert post(g, "/portal/reply", reply)["answers"] == [item]
    post(g, "/portal/reply", reply, 409)
    post(c, path + "/approve", {"version": 1, "revision": 3}, 409)
    data = c.get("/api/collab" + path).json()
    assert data["document"] == DOC and data["events"][0]["data"]["action"] == action
    decision = {
        "revision": 3,
        "response": data["events"][0]["id"],
        "action": "follow_up",
        "question": "Friday?",
    }
    result = post(c, path + "/review", decision)
    assert result["version"] == 2
    assert result["versions"][1]["scope"]["items"][-1]["text"] == "What date?"
    assert result["versions"][0]["scope"]["items"][-1]["text"] == "Friday?"
    post(g, "/portal/reply", {**reply, "revision": 4}, 409)


def test_both_approvals_and_new_scope(setup):
    c, path, _ = setup
    g, _ = share(c, path, mode="approve")
    post(c, path + "/approve", {"version": 1, "revision": 2})
    post(g, "/portal/approve", {"version": 1, "revision": 2}, 409)
    assert len(post(g, "/portal/approve", {"version": 1, "revision": 3})["approvals"]) == 2
    changed = post(
        c, path + "/publish", {"revision": 4, "document": DOC, "scope": {**SCOPE, "overview": "Updated"}}
    )
    assert changed["version"] == 2
    assert len([e for e in changed["events"] if e["kind"] == "Approved" and e["at"]]) == 2
    assert g.get("/api/collab/portal").json()["approvals"] == []


def test_migration_and_untrusted_scope(setup):
    c, path, _ = setup
    assert post(c, "/projects", {"document": DOC})["version"] == 1
    post(c, "/projects", {"document": {**DOC, "name": "Other"}}, 409)
    post(
        c,
        path + "/publish",
        {"revision": 1, "document": {**DOC, "request": "different"}, "scope": SCOPE},
        409,
    )
    post(c, path + "/publish", {"revision": 1, "document": DOC, "scope": {**SCOPE, "notes": "private"}}, 422)
    post(
        c,
        path + "/publish",
        {
            "revision": 1,
            "document": DOC,
            "scope": {**SCOPE, "items": [{"id": "proposal-z", "kind": "proposal", "text": "Unselected"}]},
        },
        422,
    )


@pytest.mark.parametrize("decision", ["accepted", "rejected"])
def test_decisions_preserve_original_and_manual_brief(setup, decision):
    c, path, _ = setup
    g, _ = share(c, path, mode="respond")
    question = g.get("/api/collab/portal").json()["scope"]["items"][1]["id"]
    post(
        g,
        "/portal/reply",
        {"item": question, "action": "clarify", "text": "Friday", "version": 1, "revision": 2},
    )
    entry = c.get("/api/collab" + path).json()["events"][0]
    body = {"response": entry["id"], "action": decision, "revision": 3}
    state = post(c, path + "/review", body)
    assert state["document"] == DOC
    assert state["events"][0]["data"]["action"] == decision
    assert state["version"] == 1
    post(c, path + "/review", {**body, "revision": 4}, 409)


def test_logout_auth_and_rate_limit(setup, monkeypatch):
    c, path, _ = setup
    timestamp = api.now()
    monkeypatch.setattr(api, "now", lambda: timestamp)
    api.limits.clear()
    post(c, "/logout", {})
    assert c.get("/api/collab" + path).status_code == 401
    post(c, "/login", {"email": "owner@example.org", "password": "long-passphrase!"})
    assert c.get("/api/collab" + path).status_code == 200
    for _ in range(19):
        post(c, "/exchange", {"token": "x" * 43}, 403)
    post(c, "/exchange", {"token": "x" * 43}, 429)
