"""Data shapes for the comparison of three interpretations."""

from datetime import datetime
from typing import Literal, Self

from pydantic import BaseModel, Field, ValidationError, model_validator

from app.schemas.interpretation import Aspect, InterpretationRun, InterpretationType, RunNumber
from app.schemas.request import ExtractionRequest

DecisionStatus = Literal["agree", "same_guess", "partially_agree", "disagree", "cannot_determine"]
# Why no status could be given.
Doubt = Literal["left_open", "only_one_run", "uncertain_match"]
PositionState = Literal["decided", "open", "not_mentioned"]


class ComparisonRequest(ExtractionRequest):
    runs: list[InterpretationRun] = Field(min_length=3, max_length=3)

    @model_validator(mode="after")
    def runs_must_be_comparable(self) -> Self:
        if {run.run_number for run in self.runs} != {1, 2, 3} or len({run.run_id for run in self.runs}) != 3:
            raise ValueError("The comparison needs three separate runs.")
        if any(run.settings != self.runs[0].settings for run in self.runs):
            raise ValueError("The runs were made with different settings, so they cannot be compared. Run all three again.")
        for run in self.runs:
            if len({item.id for item in run.items}) != len(run.items) or any(
                not item.id.startswith(f"run-{run.run_number}-") for item in run.items
            ):
                raise ValueError("The items of a run have the wrong ids.")
            if any(item.source_text and item.source_text not in self.request for item in run.items):
                raise ValueError("A quote in the runs is not in the client's message.")
        self.runs.sort(key=lambda run: run.run_number)
        return self


class DraftMember(BaseModel):
    item_id: str
    # Items with the same letter mean the same thing.
    meaning: Literal["a", "b", "c"]


class DraftDecision(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    members: list[DraftMember] = Field(min_length=1)
    certain: bool
    stated_by_client: bool
    why: str = Field(min_length=1, max_length=400)
    question: str | None = None


class Position(BaseModel):
    """How one run understood one decision."""

    run_number: RunNumber
    state: PositionState
    descriptions: list[str]
    interpretation_types: list[InterpretationType]
    # Runs that mean the same thing, without this one. Empty when the match is uncertain.
    same_as: list[RunNumber]


class Decision(BaseModel):
    id: str
    title: str
    category: Aspect
    status: DecisionStatus
    doubt: Doubt | None = None
    positions: list[Position]
    # Written by code from the status, so it always fits it.
    explanation: str
    # Written by the AI. Why the client's words allow more than one reading.
    why: str
    evidence: list[str]
    question: str


class AgreementScore(BaseModel):
    agree: int
    same_guess: int
    partially_agree: int
    disagree: int
    cannot_determine: int
    # Decisions with a clear result. Those that cannot be determined are left out.
    comparable: int
    # agree + same_guess
    consistent: int


class ComparisonInfo(BaseModel):
    provider: str
    model: str
    prompt_version: str
    compared_at: datetime


class ComparisonResponse(BaseModel):
    info: ComparisonInfo
    decisions: list[Decision]
    score: AgreementScore
    # True when two runs came back word for word the same. It is possible, but worth knowing.
    identical_runs: bool


def read_decisions(raw: list) -> list[DraftDecision]:
    decisions = []
    for entry in raw:
        try:
            decisions.append(DraftDecision.model_validate(entry))
        except ValidationError:
            continue
    return decisions


def ai_comparison_schema() -> dict:
    return {
        "type": "object",
        "properties": {
            "decisions": {
                "type": "array",
                "items": {
                    "type": "object",
                    "properties": {
                        "title": {"type": "string", "description": "The decision, in a few neutral words."},
                        "members": {
                            "type": "array",
                            "items": {
                                "type": "object",
                                "properties": {
                                    "item_id": {"type": "string"},
                                    "meaning": {"type": "string", "enum": ["a", "b", "c"]},
                                },
                                "required": ["item_id", "meaning"],
                            },
                        },
                        "certain": {"type": "boolean", "description": "False if you are not sure of the letters."},
                        "stated_by_client": {
                            "type": "boolean",
                            "description": "True only if the client's own words settle this decision.",
                        },
                        "why": {"type": "string"},
                        "question": {"type": ["string", "null"]},
                    },
                    "required": ["title", "members", "certain", "stated_by_client", "why", "question"],
                },
            }
        },
        "required": ["decisions"],
    }
