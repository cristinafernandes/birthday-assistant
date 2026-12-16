# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# Birthdays App

## Project

- An app that stores people's birthdays, reminds me of coming birthdays and answers questions about people's birthdays.

## Business Requirements
- A web app, used mainly from a phone (Android now, possibly iPhone later), that lets the user save people's birthdays
- The app shows coming birthdays and has optional reminders of people's birthdays
- It has an assistant that the user can text or speak to to make new additions and ask questions about people's birthdays
- New birthdays can also be added manually in the app
- A home-screen button opens the app already listening, so the user can speak straight to the assistant
- Reminders are shown in the app and sent as web push notifications

## Technical Details

- Database: Postgres, run locally via Docker (`docker compose`)
- Backend: Python
- Frontend: React + Vite + TypeScript, installable to the phone's home screen
- Runs on the user's laptop; the phone reaches it privately over HTTPS with Tailscale. No public hosting
- Use uv to manage Python dependencies and to run all Python scripts and tools (e.g. `uv run pytest`, `uv run uvicorn ...`), never bare `python` or `pip`
- use an agent behind the chat assistant that decides whether to save data or to retrieve data from the DB according to the user's request. 
- LLM provider: OpenRouter. The API key lives in `.env` (gitignored, never committed). Requests must set OpenRouter's provider preference `data_collection: "deny"` so providers do not retain or train on the data.
- No user management: single user, protected by one passcode (in `.env`)
- Use popular libraries
- As simple as possible but with an elegant UI

## Testing rules (mandatory) 
- Every new feature or bug fix must include automated tests. `tests/` holds the Python (pytest) backend suite; `e2e/` holds the TypeScript Playwright suite.
- Test behaviour through public interfaces, not internals. 
- Bug fix = first write a failing test that reproduces the bug, then fix it. 
- Before saying a task is done, run the FULL suite: `uv run pytest` (backend) and `npm test` (frontend, if it has unit tests).
- Never delete, skip, or weaken an existing test to make it pass. If an existing test seems wrong, stop and ask me. 
- Test commands:
  - Backend, all: `uv run pytest`
  - Backend, one test: `uv run pytest tests/test_x.py::test_name`
  - Frontend, all: `npm test`; one file: `npm test -- src/App.test.tsx` (path relative to `frontend/`)
  - E2E, all: `npm run test:e2e`; one file: `npx playwright test e2e/foo.spec.ts`
  - Live assistant check (calls OpenRouter, only when the user asks): `uv run pytest -m live`

### End-to-end tests 
- For any new user-facing flow, add a Playwright test in `e2e/`. 
- Use role/label selectors or `data-testid`, never CSS paths. 
- No `waitForTimeout`. Wait on visible outcomes with `expect(...)`. 
- Set up state via `e2e/helpers/seed.ts`, not the UI. 
- Run `npm run test:e2e` before finishing any UI change.

## Running locally

1. `docker compose up -d db` - start Postgres
2. `uv run uvicorn app.main:app --reload --port 8010` - start the backend API
3. `npm run dev` - start the frontend dev server, then open http://localhost:5173
4. For the phone: `npm run build` (the backend then serves `frontend/dist`) and `tailscale serve --bg 8010` (once; it persists)

Keep this section updated with the exact commands once they exist.

## Strategy

1. Write plan with success criteria for each phase to be checked off to PLAN.md. Include project scaffolding, including .gitignore, and rigorous unit testing.
2. Execute the plan ensuring all criteria are met
3. Carry out extensive integration testing with Playwright or similar, fixing defects
4. Only complete when the MVP is finished and tested, with the server running and ready for the user
5. Update HOW_IT_WORKS.md whenever a change affects the project’s behavior, architecture, or workflows. Describe the current system, and remove explanations that are no longer accurate. 

## Coding standards

1. Use latest stable versions of libraries and idiomatic approaches as of today
2. Keep it simple - NEVER over-engineer, ALWAYS simplify, NO unnecessary defensive programming. No extra features - focus on simplicity.
3. Be concise. Keep README minimal. IMPORTANT: no emojis
4. When hitting issues, always identify root cause before trying a fix. Prove with evidence, then fix the root cause.

## Security

- If data must leave the app, always ask beforehand and always select options in the receiving parties to not keep the data and to not train on it.  
- Never expose, log, or commit secrets, credentials, private keys, or tokens.
- Never push. Commit only when I ask.

## Completion
- Before claiming done, report what changed and which checks passed, failed, or weren't run.
- Never claim verification that wasn't performed.
