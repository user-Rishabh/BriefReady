# BriefReady

Crash-test your client's project request before you build it.

BriefReady has two parts: a Next.js website and a Python (FastAPI) backend that talks to Gemini.
Run both, each in its own terminal.

## 1. Backend

Needs Python 3.11 or newer. Commands are for Windows PowerShell.

```powershell
cd backend
py -m venv .venv
.venv\Scripts\python -m pip install -r requirements-dev.txt
copy .env.example .env
```

Open `backend/.env` and add your key after `GEMINI_API_KEY=`. Get one from
https://aistudio.google.com/apikey. Never commit or share it.

```powershell
.venv\Scripts\python -m uvicorn app.main:app --reload --port 8000
```

Check http://127.0.0.1:8000/health. It should show `"ai_configured": true`.
Restart the backend after you change `.env`.

## 2. Website

```powershell
npm install
npm run dev
```

Open http://localhost:3000

## Tests

```powershell
cd backend
.venv\Scripts\python -m pytest
.venv\Scripts\python -m scripts.live_check
.venv\Scripts\python -m scripts.evaluate_classification
```

`pytest` uses hand-written AI replies and needs no key. `scripts.live_check` sends 8 sample
messages to the real Gemini API, so it needs a key and uses some of your quota. Add a name to run one
sample, for example `scripts.live_check bakery`.

If Gemini is busy, the backend tries again once, then uses `GEMINI_FALLBACK_MODEL`.

`scripts.evaluate_classification` compares the real AI with the 24 labelled requests in
`tests/classification_cases.py`, one AI call each. The labels are our own, so quote the result as
"x of y points on our own test set".

## API

- `POST /api/analysis/extract` with `{"request": "..."}` returns the extracted requirements.
- `POST /api/analysis/classify` with `{"request": "...", "extraction": {...}}` sorts those points into
  Confirmed and Unclear, and suggests what is Missing.
- `GET /health` says whether the backend is running and has a key.

Errors look like `{"error": {"code", "message", "retryable"}}`.

## Status

- Phase 1, Foundation & UI: done
- Phase 2, Requirement Extraction: done
- Phase 3, Confirmed / Unclear / Missing: built. Run `scripts.evaluate_classification` to measure it with your key.
- Phase 4: not started

There is no login, database or project saving yet.
