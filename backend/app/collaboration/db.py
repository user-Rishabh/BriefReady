"""Persistent private projects and separate, immutable client publications."""

import os
from pathlib import Path

import sqlalchemy as sa
from dotenv import dotenv_values
from sqlalchemy import JSON, Integer, String, Table, UniqueConstraint
from sqlalchemy import Column as C
from sqlalchemy import ForeignKey as FK
from sqlalchemy.orm import Session

root = Path(__file__).resolve().parents[2]
url = (
    os.getenv("DATABASE_URL")
    or dotenv_values(root / ".env").get("DATABASE_URL")
    or f"sqlite:///{root / 'briefready.sqlite3'}"
)
engine = sa.create_engine(url.replace("postgresql://", "postgresql+psycopg://", 1), pool_pre_ping=True)
if engine.dialect.name == "sqlite":

    @sa.event.listens_for(engine, "connect")
    def enable_constraints(connection, _):
        connection.execute("PRAGMA foreign_keys=ON")
        connection.execute("PRAGMA busy_timeout=10000")


meta = sa.MetaData()


def key():
    return C("id", String(64), primary_key=True)


def ref(name, target):
    return C(name, String(64), FK(target + ".id"), nullable=False, index=True)


users = Table("owners", meta, key(), C("email", String(254), unique=True), C("password", String))
projects = Table(
    "projects",
    meta,
    key(),
    ref("owner", "owners"),
    C("source", String),
    C("document", JSON),
    C("revision", Integer),
    C("version", Integer),
    UniqueConstraint("owner", "source"),
)
versions = Table(
    "scopes",
    meta,
    key(),
    ref("project", "projects"),
    C("version", Integer),
    C("scope", JSON),
    C("at", sa.BigInteger),
    UniqueConstraint("project", "version"),
)
links = Table(
    "links",
    meta,
    key(),
    ref("project", "projects"),
    C("digest", String, unique=True),
    C("expires", sa.BigInteger),
    C("mode", String),
    C("revoked", sa.Boolean),
)
sessions = Table(
    "sessions",
    meta,
    key(),
    C("owner", FK("owners.id")),
    C("link", FK("links.id")),
    C("expires", sa.BigInteger),
)
events = Table(
    "activity",
    meta,
    key(),
    ref("project", "projects"),
    C("revision", Integer),
    C("version", Integer),
    C("kind", String),
    C("at", sa.BigInteger),
    C("data", JSON),
    UniqueConstraint("project", "revision"),
)


def database():
    with Session(engine) as db:
        yield db
