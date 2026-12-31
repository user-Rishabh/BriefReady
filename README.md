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
.venv\Scripts\python -m alembic upgrade head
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
- `/projects/<id>/check`, `lab`, `brief` and `send` are the four steps of a project. Each one fills the window and
  scrolls inside, so the main button is always visible. `src/lib/stages.ts` decides when a step is done.
- `lab` is the Interpretation Lab. It can be skipped, and it never holds up a project. Its questions join the client
  questions, and its answers wait in the Brief step until the user adds them.
- `/projects/<id>/request` edits or re-analyses the client's message.
- Older links, such as `/workspace` and `/projects/<id>/analysis`, lead to the matching new page.
- `/projects/<id>/blueprint` shows the Visual Blueprint. Send still supports offline HTML and print-to-PDF.
- `/collaborate` opens the freelancer workspace. Client links open `/review` with a private URL fragment.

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

### Interpretation Lab with real Gemini

```powershell
.venv\Scripts\python -m scripts.live_lab            # one request, at least 4 AI calls
.venv\Scripts\python -m scripts.live_lab --list     # names of all 24 requests
.venv\Scripts\python -m scripts.live_lab gym_app
```

The Lab uses only `GEMINI_MODEL`, never the fallback, so that its three runs stay equal.

The score counts decisions, not wording. `understood the same way` = Agree + Same guess. It is compared with all decisions
that have a clear result. Decisions that cannot be determined are not counted. It is not a quality score.

## API

- `POST /api/analysis/extract` with `{"request": "..."}` returns the extracted requirements.
- `POST /api/analysis/classify` with `{"request": "...", "extraction": {...}}` sorts those points into
  Confirmed and Unclear, and suggests what is Missing.
- `POST /api/brief/generate` with `{"request", "project_name", "items"}` arranges the reviewed points into a
  brief, checklist, questions and standard messages. It does not use AI.
- `POST /api/brief/message` with `{"understood", "questions", "length", "reword"}` makes the client message again.
  It uses AI only when `reword` is true.
- `POST /api/interpretation/run` with `{"request", "session_id", "run_number"}` makes one interpretation. It refuses any
  other field, so results of earlier steps cannot reach a run.
- `POST /api/interpretation/compare` with `{"request", "runs"}` compares three runs that have equal settings.
- `GET /health` says whether the backend is running and has a key.

Errors look like `{"error": {"code", "message", "retryable"}}`.

## Status

- Phase 1, Foundation & UI: done
- Phase 2, Requirement Extraction: done
- Phase 3, Confirmed / Unclear / Missing: built. Run `scripts.evaluate_classification` to measure it with your key.
- Phase 4, Brief and Client Message: built
- Phase 4.5, Clearer website structure: built
- Phase 5, Interpretation Lab: built, as step 2. Run `scripts.live_lab` to test it with your key.
- Phase 6 includes Visual Blueprint, alternative previews and selected proposals.
- Phase 7 adds private project imports, client review links and version-specific scope agreement. See [the collaboration guide](PHASE7.md).

## Where projects are saved

Each local project is saved in the browser under its own key, `briefready:project:<id>`. It holds the client's
message, the review, the brief, the client message and the Interpretation Lab history, so deleting a project removes all of it. Projects stay
on that computer and browser, and clearing the browser data removes the local originals. Imported copies, published scopes and collaboration activity are stored separately on the backend. Clearing browser data does not delete those copies.
