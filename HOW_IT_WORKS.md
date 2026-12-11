# How it works

Current state: scaffolding only (phase 1 of `PLAN.md`). The page shows a title; there are no features yet.

## Parts

- **Database:** Postgres 17 in Docker, reachable only from this machine. It holds three databases: `birthdays` (real data), `birthdays_test` (pytest) and `birthdays_e2e` (Playwright). `docker/init.sql` creates the last two when the volume is first created.
- **Backend:** FastAPI in `app/`, on port 8010. All routes are under `/api`. `GET /api/health` checks that the API can reach the database.
- **Migrations:** Alembic, using the same database address as the app.
- **Frontend:** React + Vite in `frontend/`, on port 5173. In development, Vite forwards `/api` requests to the backend.

## Configuration

`app/config.py` reads settings from environment variables, then `.env`, then defaults.

## Tests

- **pytest:** wipes and migrates `birthdays_test` at the start of each run.
- **Vitest:** component tests next to the code in `frontend/src/`.
- **Playwright:** starts its own backend (8011) and frontend (5174), so it does not disturb running dev servers. Uses a phone-sized screen.
