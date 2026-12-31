from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


Text = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True, min_length=1, max_length=4000, pattern=r"^[^\x00-\x08\x0b\x0c\x0e-\x1f\x7f]*$"
    ),
]
ID = Annotated[str, StringConstraints(pattern=r"^[a-zA-Z0-9_-]{1,100}$")]


class Credentials(Input):
    email: str = Field(max_length=254, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    password: str = Field(min_length=12, max_length=128)


class Exchange(Input):
    token: str = Field(pattern=r"^[A-Za-z0-9_-]{43}$")


class Document(Input):
    document: dict

    @model_validator(mode="after")
    def valid(self):
        doc = self.document
        if (
            doc.get("version") != 1
            or not isinstance(doc.get("id"), str)
            or not 0 < len(doc["id"]) <= 120
            or not isinstance(doc.get("request"), str)
            or not isinstance(doc.get("name"), str)
            or not isinstance(doc.get("review"), list)
            or not all(isinstance(doc.get(k), dict) for k in ("extraction", "classification"))
            or not all(
                isinstance(row, dict) and isinstance(row.get("original"), dict) for row in doc["review"]
            )
        ):
            raise ValueError("Invalid project")
        return self


class Preview(Input):
    heading: Text
    lines: list[Text] = Field(max_length=40)


class Item(Input):
    id: ID
    kind: Literal[
        "included",
        "excluded",
        "unclear",
        "missing",
        "question",
        "proposal",
        "client",
        "freelancer",
        "constraint",
        "deliverable",
    ]
    text: Text
    preview: list[Preview] = Field(default_factory=list, max_length=12)


class Scope(Input):
    title: Text
    overview: Text
    items: list[Item] = Field(min_length=1, max_length=300)

    @model_validator(mode="after")
    def unique_ids(self):
        if len({i.id for i in self.items}) != len(self.items):
            raise ValueError("Duplicate item")
        if any(i.preview and i.kind != "proposal" for i in self.items):
            raise ValueError("Unexpected preview")
        return self


class Revision(Input):
    revision: int = Field(ge=0)


class Publish(Revision, Document):
    scope: Scope


class Share(Revision):
    mode: Literal["read", "respond", "approve"] = "read"
    days: int = Field(default=7, ge=1, le=90)


class Approval(Revision):
    version: int = Field(gt=0)


class Reply(Approval):
    item: ID
    action: Literal["clarify", "accept", "reject", "change"]
    text: str = Field(default="", max_length=4000, pattern=r"^[^\x00-\x08\x0b\x0c\x0e-\x1f\x7f]*$")


class Decision(Revision):
    response: ID
    action: Literal["accepted", "rejected", "follow_up"]
    question: Text | None = None
