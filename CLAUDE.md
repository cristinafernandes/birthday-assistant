# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) and other coding agents working in this repository. Human contributors: see CONTRIBUTING.md, which follows the same rules.

# Birthdays App

## Project

A self-hosted app that stores people's birthdays, shows the coming ones, sends reminders, and answers questions about them through an assistant you can type or speak to.

## Product
- A web app, used mainly from a phone (Android and iPhone), that saves people's birthdays
- Shows coming birthdays as a list and a calendar, with optional reminders
- An assistant the user can type or speak to, to add birthdays and ask about them
- Birthdays can also be added by hand
- A home-screen shortcut opens the app already listening, so the user can speak straight to the assistant
- Reminders are shown in the app and sent as web push notifications
- One person per installation: no accounts, one passcode
- Interface in English; dates follow the browser's locale

## Technical details

- Database: Postgres, in Docker (`docker compose`)
- Backend: Python (FastAPI, SQLAlchemy, Alembic)
- Frontend: React + Vite + TypeScript, installable to the phone's home screen
- Runs on the owner's own computer; phones reach it privately over HTTPS, for example with Tailscale. No public hosting is assumed
- Use uv to manage Python dependencies and to run all Python scripts and tools (e.g. `uv run pytest`, `uv run uvicorn ...`), never bare `python` or `pip`
- An agent behind the chat assistant decides whether to save data or retrieve it from the database, according to the request
- LLM provider: OpenRouter. The API key lives in `.env` (gitignored, never committed). Every request must set OpenRouter's provider preference `data_collection: "deny"` so providers do not retain or train on the data
- Speech-to-text runs locally (faster-whisper); audio never leaves the computer
- Use popular libraries
- As simple as possible, with an elegant UI

## Testing rules (mandatory)
- Every new feature or bug fix must include automated tests. `tests/` holds the Python (pytest) backend suite; `e2e/` holds the TypeScript Playwright suite; frontend unit tests (Vitest) sit next to the code in `frontend/src/`.
- Test behaviour through public interfaces, not internals.
- Bug fix = first write a failing test that reproduces the bug, then fix it.
- Before saying a task is done, run the FULL suite: `uv run pytest`, `npm test` and `npm run test:e2e`.
- Never delete, skip, or weaken an existing test to make it pass. If an existing test seems wrong, stop and ask the maintainer (or the person you are working for).
- Tests never call real outside services. `uv run pytest -m live` calls OpenRouter and runs only when explicitly asked.
- Test commands:
  - Backend, all: `uv run pytest`
  - Backend, one test: `uv run pytest tests/test_x.py::test_name`
  - Frontend, all: `npm test`; one file: `npm test -- src/App.test.tsx` (path relative to `frontend/`)
  - E2E, all: `npm run test:e2e`; one file: `npx playwright test e2e/foo.spec.ts`
  - Live assistant check (calls OpenRouter, only on request): `uv run pytest -m live`

### End-to-end tests
- For any new user-facing flow, add a Playwright test in `e2e/`.
- Use role/label selectors or `data-testid`, never CSS paths.
- No `waitForTimeout`. Wait on visible outcomes with `expect(...)`.
- Set up state via `e2e/helpers/seed.ts`, not the UI.
- Run `npm run test:e2e` before finishing any UI change.

## Running

Everyday use (Docker): `docker compose up -d`, then open http://localhost:8010. Update with `git pull` then `docker compose up -d --build`.

Development:
1. `docker compose up -d --wait db` - start Postgres only
2. `uv run alembic upgrade head` - apply migrations
3. `uv run uvicorn app.main:app --reload --port 8010` - start the backend API (stop the Docker `app` service first, as it uses the same port)
4. `npm run dev` - start the frontend dev server, then open http://localhost:5173

Keep README.md and this section in step with the exact commands.

## Coding standards

1. Use the latest stable versions of libraries and idiomatic approaches
2. Keep it simple - never over-engineer, always simplify, no unnecessary defensive programming, no features beyond what was asked
3. Be concise. Keep the README focused. No emojis
4. When hitting issues, identify the root cause before trying a fix. Prove it with evidence, then fix the root cause
5. Update HOW_IT_WORKS.md whenever a change affects the project's behaviour, architecture or workflows. Describe the current system and remove explanations that are no longer accurate

## Privacy and security

- Personal data stays on the owner's computer. Anything new that would send data elsewhere must be agreed with the maintainer first, use the receiving service's options to not keep or train on it, and be listed in PRIVACY.md.
- Never expose, log or commit secrets, credentials, private keys, tokens or real personal data. Test data and screenshots use made-up names.
- Never push, and commit only when asked.

## Completion
- Before claiming done, report what changed and which checks passed, failed, or were not run.
- Never claim verification that was not performed.
