"""Turns three positions into a status, and the statuses into counts. No AI is involved."""

from collections import Counter

from app.schemas.collision import AgreementScore, Decision, DecisionStatus, Doubt

LEFT_OPEN = "open"
NOT_MENTIONED = None


def judge(meanings: list[str | None], *, certain: bool, supported: bool) -> tuple[DecisionStatus, Doubt | None]:
    """meanings holds one value per run: a meaning, LEFT_OPEN or NOT_MENTIONED.

    supported says whether the client's own words settle the decision. Agreement without support is only a shared guess.
    """
    decided = [meaning for meaning in meanings if meaning not in (LEFT_OPEN, NOT_MENTIONED)]
    if not decided:
        return "cannot_determine", "left_open"
    if len(decided) == 1:
        return "cannot_determine", "left_open" if LEFT_OPEN in meanings else "only_one_run"
    if not certain:
        return "cannot_determine", "uncertain_match"

    different = len(set(decided))
    if different == len(decided) and different > 1:
        return "disagree", None
    if different > 1 or len(decided) < len(meanings):
        return "partially_agree", None
    return ("agree" if supported else "same_guess"), None


def count_agreement(decisions: list[Decision]) -> AgreementScore:
    counts = Counter(decision.status for decision in decisions)
    consistent = counts["agree"] + counts["same_guess"]
    return AgreementScore(
        agree=counts["agree"],
        same_guess=counts["same_guess"],
        partially_agree=counts["partially_agree"],
        disagree=counts["disagree"],
        cannot_determine=counts["cannot_determine"],
        comparable=consistent + counts["partially_agree"] + counts["disagree"],
        consistent=consistent,
    )
