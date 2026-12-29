# BriefReady

Turn unclear client requests into clear project briefs.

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

The website needs Node.js 20.9 or newer. Its tests need 22.12 or newer.

Open http://localhost:3000

## Pages

- `/` explains the product.
- `/dashboard`, `/projects`, `/projects/new` and `/settings` are the application.
- `/projects/<id>/check`, `brief` and `send` are the three steps of a project. Each one fills the window and
  scrolls inside, so the main button is always visible. `src/lib/stages.ts` decides when a step is done.
- `/projects/<id>/request` edits or re-analyses the client's message.
- Older links, such as `/workspace` and `/projects/<id>/analysis`, lead to the matching new page.

## Tests

For the website, from the main folder: `npm test`. For the backend:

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
- `POST /api/brief/generate` with `{"request", "project_name", "items"}` arranges the reviewed points into a
  brief, checklist, questions and standard messages. It does not use AI.
- `POST /api/brief/message` with `{"understood", "questions", "length", "reword"}` makes the client message again.
  It uses AI only when `reword` is true.
- `GET /health` says whether the backend is running and has a key.

Errors look like `{"error": {"code", "message", "retryable"}}`.

## Status

- Phase 1, Foundation & UI: done
- Phase 2, Requirement Extraction: done
- Phase 3, Confirmed / Unclear / Missing: built. Run `scripts.evaluate_classification` to measure it with your key.
- Phase 4, Brief and Client Message: built
- Phase 4.5, Clearer website structure: built
- Phase 5: not started

## Where projects are saved

Each project is saved in the browser under its own key, `briefready:project:<id>`. It holds the client's
message, the review, the brief and the client message, so deleting a project removes all of it. Projects stay
on that computer and browser, and clearing the browser data removes them. There is no login or database.
