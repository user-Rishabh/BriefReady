"""Data shapes for questions and messages to the client."""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

Priority = Literal["high", "medium", "low"]
MessageLength = Literal["concise", "detailed"]


class PrioritisedQuestion(BaseModel):
    id: str
    entry_id: str
    question: str
    options: list[str]
    priority: Priority
    # Why the question has this priority, in words the user can check.
    priority_reason: str


class MessageQuestion(BaseModel):
    question: str = Field(min_length=1, max_length=400)
    options: list[str] = Field(default=[], max_length=8)


class MessageRequest(BaseModel):
    """Everything the message may mention, as it stands after the user's edits."""

    model_config = ConfigDict(extra="forbid")

    understood: list[str] = Field(default=[], max_length=150)
    questions: list[MessageQuestion] = Field(default=[], max_length=130)
    length: MessageLength
    # False builds the standard message without AI. True asks the AI to reword it.
    reword: bool = False


class ClientMessages(BaseModel):
    concise: str
    detailed: str


class MessageResponse(BaseModel):
    message: str
    source: Literal["standard", "ai"]
    # Set when an AI version was refused by the rules.
    notice: str | None = None
