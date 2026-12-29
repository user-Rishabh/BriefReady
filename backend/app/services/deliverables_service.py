"""Finds the work that can be ticked off, and the work that still waits for an answer."""

from app.schemas.brief import BriefEntry
from app.schemas.deliverables import Deliverable, WaitingDeliverable
from app.schemas.requirements import Category

DELIVERABLE_CATEGORIES = {
    str(category)
    for category in (
        Category.PAGE,
        Category.SCREEN,
        Category.MODULE,
        Category.UI_COMPONENT,
        Category.FEATURE,
        Category.USER_ACTION,
        Category.WORKFLOW,
        Category.INTEGRATION,
        Category.PAYMENT_OR_ORDERING,
        Category.AUTHENTICATION,
        Category.DELIVERABLE,
    )
}


def list_deliverables(entries: list[BriefEntry]) -> list[Deliverable]:
    return [
        Deliverable(id=f"deliverable-{entry.id}", entry_id=entry.id)
        for entry in entries
        if entry.section == "scope" and (entry.category in DELIVERABLE_CATEGORIES or entry.confirmed_by_user)
    ]


def list_waiting(entries: list[BriefEntry]) -> list[WaitingDeliverable]:
    return [
        WaitingDeliverable(entry_id=entry.id, text=entry.text, reason=entry.reason or "")
        for entry in entries
        if entry.section == "unresolved"
        and entry.status == "to_be_confirmed"
        and entry.category in DELIVERABLE_CATEGORIES
    ]
