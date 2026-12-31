import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.routes import analysis, blueprint, brief, interpretation
from app.core.config import get_settings
from app.core.errors import AnalysisError
from app.collaboration.api import router as collaboration_router

logger = logging.getLogger("briefready")

# Enough for the longest message together with its extracted points, or with three interpretations.
MAX_BODY_BYTES = 256 * 1024

app = FastAPI(title="BriefReady API", version="0.5.0")


@app.middleware("http")
async def limit_body_size(request: Request, call_next):
    if request.method == "POST":
        length = request.headers.get("content-length", "")
        if not length.isdigit():
            error = AnalysisError("length_required", "The request size is missing.", 411, retryable=False)
            return JSONResponse(error.to_body(), status_code=411)
        limit = 4 * 1024 * 1024 if request.url.path.startswith("/api/collab/projects") else MAX_BODY_BYTES
        if int(length) > limit:
            error = AnalysisError("too_large", "This request is too large.", 413, retryable=False)
            return JSONResponse(error.to_body(), status_code=413)
    return await call_next(request)


# Added after the size limit so that size errors also carry CORS headers.
app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().allowed_origins,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


@app.exception_handler(AnalysisError)
async def handle_analysis_error(_: Request, exc: AnalysisError) -> JSONResponse:
    return JSONResponse(exc.to_body(), status_code=exc.status_code)


@app.exception_handler(RequestValidationError)
async def handle_validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
    """Replaces the default response, which repeats the submitted text."""
    first = exc.errors()[0]
    is_ours = first.get("type") == "value_error"
    message = first["msg"].removeprefix("Value error, ") if is_ours else "The request is not in the expected format."
    error = AnalysisError("invalid_request", message, 422, retryable=False)
    return JSONResponse(error.to_body(), status_code=422)


@app.get("/health")
async def health() -> dict:
    """Says whether the server is up and has a key. It does not call the AI."""
    return {"status": "ok", "ai_configured": bool(get_settings().gemini_api_key.get_secret_value().strip())}


app.include_router(analysis.router)
app.include_router(brief.router)
app.include_router(interpretation.router)
app.include_router(blueprint.router)
app.include_router(collaboration_router)
