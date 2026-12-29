"""Errors that are safe to show to the user."""


class AnalysisError(Exception):
    def __init__(self, code: str, message: str, status_code: int, retryable: bool) -> None:
        super().__init__(code)
        self.code = code
        self.message = message
        self.status_code = status_code
        self.retryable = retryable

    def to_body(self) -> dict:
        return {"error": {"code": self.code, "message": self.message, "retryable": self.retryable}}


def not_configured() -> AnalysisError:
    return AnalysisError(
        "not_configured",
        "The analysis service has no working AI key. Check GEMINI_API_KEY in backend/.env, then restart the backend.",
        503,
        retryable=False,
    )


def model_unavailable() -> AnalysisError:
    return AnalysisError(
        "model_unavailable",
        "An AI model name was not accepted. Check GEMINI_MODEL and GEMINI_FALLBACK_MODEL in backend/.env.",
        503,
        retryable=False,
    )


def rate_limited() -> AnalysisError:
    return AnalysisError(
        "rate_limited",
        "The AI usage limit has been reached. Wait a minute, then try again.",
        429,
        retryable=True,
    )


def timed_out() -> AnalysisError:
    return AnalysisError("timeout", "The analysis took too long. Try again.", 504, retryable=True)


def service_unavailable() -> AnalysisError:
    return AnalysisError(
        "ai_unavailable", "The AI service could not be reached. Try again in a moment.", 502, retryable=True
    )


def service_busy() -> AnalysisError:
    return AnalysisError(
        "ai_busy", "The AI service is busy right now. Wait a minute, then try again.", 503, retryable=True
    )


def already_running() -> AnalysisError:
    return AnalysisError(
        "already_running", "An earlier attempt of this run is still finishing. Wait a moment, then try again.", 409, retryable=True
    )


def content_blocked() -> AnalysisError:
    return AnalysisError(
        "content_blocked",
        "The AI service declined to process this text. Edit the request and try again.",
        422,
        retryable=False,
    )


def invalid_ai_output() -> AnalysisError:
    return AnalysisError(
        "invalid_ai_output",
        "The AI returned a result that could not be read. Nothing was saved. Try again.",
        502,
        retryable=True,
    )
