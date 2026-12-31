"""All project mutations are serialized through a revision compare-and-set."""

import hashlib
import secrets
import time
from threading import Lock
from uuid import uuid4

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError

from app.core.config import get_settings

from .db import database, events, links, projects, sessions, users, versions
from .models import (
    Approval,
    Credentials,
    Decision,
    Document,
    Exchange,
    Publish,
    Reply,
    Revision,
    Share,
)

hasher = PasswordHasher()
dummy = hasher.hash(secrets.token_hex(24))
limits = {}
lock = Lock()


def now():
    return int(time.time())


def uid():
    return uuid4().hex


def digest(raw):
    return hashlib.sha256(raw.encode()).hexdigest()


def require(ok, code=403, message="Access denied"):
    if not ok:
        raise HTTPException(code, message)


def guard(request: Request, response: Response):
    response.headers["Cache-Control"] = "private, no-store"
    origin = request.headers.get("origin")
    require(not origin or origin in get_settings().allowed_origins)
    if request.method != "GET":
        require(
            request.headers.get("x-briefready") == "1"
            and request.headers.get("content-type", "").split(";")[0] == "application/json"
        )
    auth = request.url.path.endswith(("/login", "/register", "/exchange"))
    key = (request.client.host if request.client else "local", auth)
    minute = now() // 60
    with lock:
        if len(limits) > 1000:
            for k in list(limits):
                if limits[k][0] != minute:
                    del limits[k]
        bucket, count = limits.get(key, (minute, 0))
        count = count + 1 if bucket == minute else 1
        limits[key] = (minute, count)
        require(count <= (20 if auth else 240), 429, "Please try again in a minute.")


router = APIRouter(prefix="/api/collab", dependencies=[Depends(guard)], tags=["collaboration"])
DB = Depends(database)


def one(db, table, *where):
    return db.execute(select(table).where(*where)).mappings().first()


def session(db, **values):
    raw = secrets.token_urlsafe(32)
    db.execute(sessions.delete().where(sessions.c.expires <= now()))
    db.execute(sessions.insert().values(id=digest(raw), expires=now() + 28800, **values))
    return raw


@router.post("/register")
@router.post("/login")
def login(body: Credentials, request: Request, response: Response, db=DB):
    email = body.email.lower()
    if request.url.path.endswith("/register"):
        owner = uid()
        try:
            db.execute(users.insert().values(id=owner, email=email, password=hasher.hash(body.password)))
        except IntegrityError:
            raise HTTPException(409, "Account unavailable")
    else:
        user = one(db, users, users.c.email == email)
        try:
            hasher.verify(user.password if user else dummy, body.password)
        except VerifyMismatchError:
            raise HTTPException(401, "Invalid credentials")
        require(user, 401)
        owner = user.id
    raw = session(db, owner=owner)
    db.commit()
    local = request.headers.get("origin") in ("http://localhost:3000", "http://127.0.0.1:3000")
    response.set_cookie("br_owner", raw, httponly=True, secure=not local, samesite="strict", max_age=28800)
    return {"email": email}


def owner(request: Request, db=DB):
    s = one(
        db, sessions, sessions.c.id == digest(request.cookies.get("br_owner", "")), sessions.c.expires > now()
    )
    require(s and s.owner, 401, "Please sign in")
    return s.owner


OWNER = Depends(owner)


@router.post("/logout")
def logout(request: Request, response: Response, db=DB):
    db.execute(sessions.delete().where(sessions.c.id == digest(request.cookies.get("br_owner", ""))))
    db.commit()
    response.delete_cookie("br_owner")
    return {"ok": True}


def owned(db, oid, pid):
    p = one(db, projects, projects.c.id == pid, projects.c.owner == oid)
    require(p, 404, "Project unavailable")
    return p


def history(db, p):
    return (
        db.execute(select(events).where(events.c.project == p.id).order_by(events.c.revision.desc()))
        .mappings()
        .all()
    )


def scopes(db, p):
    return (
        db.execute(select(versions).where(versions.c.project == p.id).order_by(versions.c.version.desc()))
        .mappings()
        .all()
    )


def details(db, p):
    grants = (
        db.execute(
            select(links.c.id, links.c.mode, links.c.revoked, links.c.expires).where(links.c.project == p.id)
        )
        .mappings()
        .all()
    )
    return {**p, "events": history(db, p), "versions": scopes(db, p), "links": grants}


@router.get("/projects")
def listing(db=DB, oid=OWNER):
    rows = db.execute(select(projects).where(projects.c.owner == oid)).mappings()
    return {
        "email": one(db, users, users.c.id == oid).email,
        "projects": [
            {"id": r.id, "name": r.document["name"], "source": r.source, "version": r.version} for r in rows
        ],
    }


@router.post("/projects")
def migrate(body: Document, db=DB, oid=OWNER):
    doc = body.document
    p = one(db, projects, projects.c.owner == oid, projects.c.source == doc["id"])
    if p:
        require(p.document == doc, 409, "A different copy is saved. Open it to compare before publishing.")
        return details(db, p)
    pid = uid()
    try:
        db.execute(
            projects.insert().values(id=pid, source=doc["id"], owner=oid, document=doc, revision=0, version=0)
        )
        db.commit()
    except IntegrityError:
        raise HTTPException(409, "Already imported. Refresh to compare.")
    return details(db, owned(db, oid, pid))


@router.get("/projects/{pid}")
def get_project(pid: str, db=DB, oid=OWNER):
    return details(db, owned(db, oid, pid))


def change(db, p, body, kind, data=None, scope=None, **fields):
    version = p.version + int(scope is not None)
    require(
        body.revision == p.revision and getattr(body, "version", p.version) == p.version,
        409,
        "This project changed. Refresh and compare before continuing.",
    )
    result = db.execute(
        update(projects)
        .where(projects.c.id == p.id, projects.c.revision == p.revision)
        .values(revision=p.revision + 1, version=version, **fields)
    )
    require(result.rowcount == 1, 409, "Another update arrived. Refresh and compare.")
    base = {"project": p.id, "version": version, "at": now()}
    if scope is not None:
        require(len(scope["items"]) <= 300, 422, "This scope already contains 300 items.")
        db.execute(versions.insert().values(**base, id=uid(), scope=scope))
    db.execute(events.insert().values(**base, id=uid(), revision=p.revision + 1, kind=kind, data=data or {}))


def finish(db, p):
    db.commit()
    return details(db, owned(db, p.owner, p.id))


@router.post("/projects/{pid}/publish")
def publish(pid: str, body: Publish, db=DB, oid=OWNER):
    p = owned(db, oid, pid)
    doc = body.document
    require(
        doc["id"] == p.source and doc["request"] == p.document["request"],
        409,
        "Original request must be preserved.",
    )
    scope = body.scope.model_dump()
    # Only explicitly selected alternatives can carry visual preview blocks.
    blueprint = doc.get("blueprint") or {}
    for item in scope["items"]:
        if item["kind"] != "proposal":
            continue
        element = item["id"].removeprefix("proposal-")
        try:
            selected = blueprint["userStates"][element]["proposal"]["alternativeId"]
            choices = blueprint["alternativesByElement"].get(element, {}).get("alternatives", [])
            alt = next((a for a in choices if a["id"] == selected), None)
            blocks = (
                [
                    {
                        "heading": b["heading"],
                        "lines": b["items"] + [f["label"] + " — " + f["value"] for f in b["fields"]],
                    }
                    for b in alt["blocks"]
                ]
                if alt
                else []
            )
            require(item["preview"] == blocks, 422, "Preview differs from selected proposal")
        except (TypeError, KeyError, AttributeError):
            raise HTTPException(422, "Select a valid proposal first")
    change(db, p, body, "Scope published", scope=scope, document=doc)
    return finish(db, p)


@router.post("/projects/{pid}/links")
def share(pid: str, body: Share, db=DB, oid=OWNER):
    p = owned(db, oid, pid)
    require(p.version, 409, "Publish a scope first.")
    raw = secrets.token_urlsafe(32)
    change(db, p, body, "Link created", {"mode": body.mode})
    db.execute(
        links.insert().values(
            id=uid(),
            project=pid,
            digest=digest(raw),
            mode=body.mode,
            expires=now() + body.days * 86400,
            revoked=False,
        )
    )
    return {**finish(db, p), "token": raw}


@router.post("/projects/{pid}/links/{lid}/revoke")
def revoke(pid: str, lid: str, body: Revision, db=DB, oid=OWNER):
    p = owned(db, oid, pid)
    change(db, p, body, "Link revoked")
    require(
        db.execute(
            update(links).where(links.c.id == lid, links.c.project == pid).values(revoked=True)
        ).rowcount,
        404,
        "Link unavailable",
    )
    return finish(db, p)


def valid_link(db, condition):
    link = one(db, links, condition, links.c.expires > now(), links.c.revoked.is_(False))
    require(link, 403, "Link expired or unavailable.")
    return link


@router.post("/exchange")
def exchange(body: Exchange, db=DB):
    grant = valid_link(db, links.c.digest == digest(body.token))
    raw = session(db, link=grant.id)
    db.commit()
    return {"session": raw}


def guest(request: Request, db=DB):
    raw = request.headers.get("authorization", "").removeprefix("Bearer ")
    s = one(db, sessions, sessions.c.id == digest(raw), sessions.c.expires > now())
    require(s and s.link, 403, "Reopen the original link to continue.")
    grant = valid_link(db, links.c.id == s.link)
    return grant, one(db, projects, projects.c.id == grant.project)


GUEST = Depends(guest)


def handle(version, item):
    return digest(version.id + ":" + item)[:32]


def public(db, pair):
    grant, p = pair
    version = one(db, versions, versions.c.project == p.id, versions.c.version == p.version)
    # No project document, owner details, internal activity or replies from other links.
    current = [e for e in history(db, p) if e.version == p.version]
    safe_scope = {
        **version.scope,
        "items": [{**i, "id": handle(version, i["id"])} for i in version.scope["items"]],
    }
    return {
        "scope": safe_scope,
        "version": p.version,
        "revision": p.revision,
        "mode": grant.mode,
        "approvals": [{"role": e.data["role"], "at": e.at} for e in current if e.kind == "Approved"],
        "answers": [
            handle(version, e.data["item"])
            for e in current
            if e.kind == "Response" and e.data["link"] == grant.id
        ],
    }


@router.get("/portal")
def portal(db=DB, pair=GUEST):
    return public(db, pair)


@router.post("/portal/reply")
def reply(body: Reply, db=DB, pair=GUEST):
    grant, p = pair
    require(grant.mode in ("respond", "approve"))
    state = public(db, pair)
    require(body.version == p.version, 409, "This scope changed. Refresh and compare.")
    version = one(db, versions, versions.c.project == p.id, versions.c.version == p.version)
    item = next((i for i in version.scope["items"] if handle(version, i["id"]) == body.item), None)
    require(
        item and (item["kind"] == "proposal" or body.action in ("clarify", "change")), 422, "Invalid response"
    )
    require(body.text.strip() or body.action in ("accept", "reject"), 422, "Add a response.")
    require(
        not state["approvals"] or not any(a["role"] == "client" for a in state["approvals"]),
        409,
        "This version already has client approval.",
    )
    change(
        db,
        p,
        body,
        "Response",
        {
            "item": item["id"],
            "label": item["text"],
            "action": body.action,
            "text": body.text.strip(),
            "link": grant.id,
        },
    )
    valid_link(db, links.c.id == grant.id)
    db.commit()
    return public(db, guest_from_link(db, grant))


def guest_from_link(db, grant):
    return valid_link(db, links.c.id == grant.id), one(db, projects, projects.c.id == grant.project)


@router.post("/projects/{pid}/review")
def review(pid: str, body: Decision, db=DB, oid=OWNER):
    p = owned(db, oid, pid)
    log = history(db, p)
    source = next((e for e in log if e.id == body.response and e.kind == "Response"), None)
    require(source, 404, "Response unavailable")
    require(not any(e.data.get("response") == body.response for e in log), 409, "Already reviewed")
    scope = None
    if body.action == "follow_up":
        require(body.question, 422, "Enter a question.")
        scope = scopes(db, p)[0].scope
        scope["items"].append({"id": uid(), "kind": "question", "text": body.question, "preview": []})
    change(db, p, body, "Reviewed", body.model_dump(exclude={"revision"}), scope=scope)
    return finish(db, p)


def approve(db, p, body, role, link=None):
    rows = history(db, p)
    require(
        p.version
        and not any(e.version == p.version and e.kind == "Approved" and e.data["role"] == role for e in rows),
        409,
        "No pending approval.",
    )
    reviewed = {e.data.get("response") for e in rows}
    require(
        not any(e.kind == "Response" and e.id not in reviewed for e in rows),
        409,
        "The freelancer must review outstanding responses first.",
    )
    change(db, p, body, "Approved", {"role": role, "link": link})


@router.post("/projects/{pid}/approve")
def owner_approve(pid: str, body: Approval, db=DB, oid=OWNER):
    p = owned(db, oid, pid)
    approve(db, p, body, "freelancer")
    return finish(db, p)


@router.post("/portal/approve")
def client_approve(body: Approval, db=DB, pair=GUEST):
    grant, p = pair
    require(grant.mode == "approve")
    approve(db, p, body, "client", grant.id)
    valid_link(db, links.c.id == grant.id)
    db.commit()
    return public(db, guest_from_link(db, grant))
