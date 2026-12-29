from pydantic import BaseModel, ConfigDict, field_validator

REQUEST_MIN_LENGTH = 20
REQUEST_MAX_LENGTH = 5000


class ExtractionRequest(BaseModel):
    """The client's message. It is kept exactly as sent so that quotes can be checked against it."""

    model_config = ConfigDict(extra="forbid")

    request: str

    @field_validator("request")
    @classmethod
    def check_length(cls, value: str) -> str:
        length = len(value.strip())
        if length == 0:
            raise ValueError("Paste the client's request before analysing it.")
        if length < REQUEST_MIN_LENGTH:
            raise ValueError(f"This is too short to check. Add at least {REQUEST_MIN_LENGTH} characters.")
        if len(value) > REQUEST_MAX_LENGTH:
            raise ValueError(f"This is too long. Shorten it to {REQUEST_MAX_LENGTH:,} characters or fewer.")
        return value
