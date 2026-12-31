# Client collaboration and project scope agreement

## Try the workflow

1. Use the same browser and origin as your local project. Open All Projects → Client reviews and saved scopes, or Send → Client review. Create a freelancer account with an email and a password of at least 12 characters.
2. Choose one local project and import it. This sends the private document, including the original request and notes, to your signed-in account. Import checks the saved copy. Repeating the same import reuses the copy. A different document with the same source ID requires manual comparison. Keep the old local project as a backup.
3. In Prepare, inspect the project name, overview and every item. Choose the appropriate section, add follow-up questions and remove material that should stay private. Unchecked missing suggestions are omitted by default. The original local project and the imported document are independent. Use the private comparison panel to bring later browser edits into a draft explicitly.
4. Publishing creates an immutable scope version. Review it under Agreement. In Share, choose view only, respond, or respond and approve. Set expiry between 1 and 90 days. Copy the new link immediately and send it privately. Any active link follows future published versions, including follow-ups. Revoke obsolete links.
5. Open the link in a separate browser profile to test client access. Leave any item unanswered or send a clarification, request changes, accept or reject a proposal. Refresh activity in the owner inbox. Each reply stays attached to its original item and version.
6. Review replies individually. Accepting a clarification only records the decision. Add reviewed wording to the private brief draft separately, reconcile any superseded items and publish when ready. Publishing a follow-up also creates a version. Unpublished draft edits remain in the current tab.
7. Approve explicitly from each side. Pending replies must be reviewed first. An approval covers only the displayed version and included work. Material changes must be published to update the shared scope. Older approvals remain in History. This workflow records project scope and does not provide legal signatures or identity verification.

## Operations

- Run `python -m alembic upgrade head` from backend using the project virtual environment before starting FastAPI. The default database is backend/briefready.sqlite3. Keep it private, outside source control, and back it up before changes. The initial revision is 001. A downgrade drops collaboration data. Restore from a verified backup for recovery.
- Hosted installations should use a durable PostgreSQL database via DATABASE_URL, a protected connection and encrypted backups. The Render configuration expects that variable. Use a single migration job per release. Configure the Next server's BRIEFREADY_API with the trusted backend origin, without a trailing slash. Set FRONTEND_ORIGINS to the exact HTTPS site origin on FastAPI. NEXT_PUBLIC_API_URL still controls the existing analysis tools. Do not expose a loopback URL to external clients.
- Owner sessions expire after eight hours. Password hashes use Argon2id. The browser cookie is HttpOnly, SameSite Strict and secure except on the two local development origins. Writes require JSON and a custom header. Browser origins are checked. Client links use 32 random bytes and a fragment exchanged for an eight-hour session held in sessionStorage. The server checks link scope, expiry and revocation on every guest request. The database stores token digests. Keep request bodies, cookies and authorization headers out of logs.
- Session ownership and project permissions are checked by FastAPI. The portal only receives published text, selected preview blocks, opaque per-version handles, approval status and the current link's answered-item handles. User content renders as text. Owners decide what prose to publish. Downloaded HTML and PDF copies cannot be revoked.
- Each project has a revision counter for all mutations and a separate scope version. A stale write returns HTTP 409. Refresh and reconcile before resubmitting. Refresh activity is manual. There is no client view tracking or outbound notification service.
- For a hosted rollout, configure per-user and per-IP limits at a trusted gateway. The local limiter uses in-process counters and sees the proxy's network address. Add account verification and recovery before broad public registration. Review retention policies and restrict local file access on shared computers.
- Test commands are `python -m pytest` in backend, then `npm test` and `npm run build` at repository root. Automated collaboration tests use isolated SQLite databases and need no Gemini key. Live analysis still requires GEMINI_API_KEY.

## Implementation report

The starting revision was `b57c1c4`. The original Check, Lab, Brief, Blueprint, offline preview and Send workflows remain available.

| Files | What changed |
| --- | --- |
| `backend/app/collaboration/db.py`, `backend/alembic.ini`, `backend/migrations/env.py`, `backend/migrations/versions/001_collaboration.py` | SQLAlchemy storage and Alembic revision 001 for owners, projects, scopes, links, sessions and activity. The activity log stores replies, decisions and approvals with the project, version and timestamp. |
| `backend/app/collaboration/__init__.py`, `api.py`, `models.py`, `backend/app/main.py` | FastAPI routes, validation, password and session handling, publication, link exchange and revocation, restricted portal views, review and approvals. Private project uploads allow 4 MiB. Other requests retain the 256 KiB limit. |
| `backend/requirements.txt`, `render.yaml`, `.gitignore` | Pinned database, migration, password and PostgreSQL dependencies, hosted startup migration and local database exclusion. |
| `next.config.ts`, `src/app/(app)/projects/page.tsx`, `src/components/project/send-step.tsx` | Same-origin API proxy, review-page privacy headers and navigation from All Projects and Send. |
| `src/app/collaborate/page.tsx`, `src/lib/collaboration.ts` | Account access, verified import, private comparison, scope preparation, link management, inbox, deliberate brief additions, manual refresh and version history. |
| `src/app/review/page.tsx`, `src/components/project/agreement.tsx` | Account-free client review, proposal illustrations, replies and the shared agreement view. |
| `backend/tests/test_collaboration.py`, `src/lib/collaboration.test.ts` | Eleven backend cases and three frontend cases added for sharing, access boundaries, stale writes, owner decisions, approvals, local preservation and draft preparation. |
| `README.md`, `PHASE7.md` | Setup, user workflow, verification and operational limitations. |

### Local verification

The original suites passed 388 backend and 83 frontend tests. After changes, 399 backend tests and 86 frontend tests passed. The Next.js production build completed all 17 static pages and TypeScript checks. Ruff passed for the new Python modules, migrations and collaboration tests. ESLint passed for the two new routes, agreement component, collaboration helper and test, Send component and Next configuration. The local SQLite database reported revision 001 at head.

The running website returned HTTP 200 for /projects, /collaborate and /review. Anonymous project listing and invalid login both returned 401 through the Next.js proxy once FastAPI was ready. The backend reported healthy with AI unconfigured.

Conflict tests use competing writes from the same starting revision. They do not measure production concurrency or load. The browser UI was checked through HTTP endpoints only. Hosted PostgreSQL, real external client devices, browser interaction across two signed-in sessions and live Gemini calls were outside this local verification. No existing browser data was imported automatically and no external links were sent.
