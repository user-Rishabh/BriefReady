from pydantic import BaseModel


class Deliverable(BaseModel):
    """Confirmed work that can be ticked off. Its wording follows the brief entry."""

    id: str
    entry_id: str


class WaitingDeliverable(BaseModel):
    """Work the client mentioned that cannot be agreed until a question is answered."""

    entry_id: str
    text: str
    reason: str
