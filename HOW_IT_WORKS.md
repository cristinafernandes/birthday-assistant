# How it works

Current state: phases 1-2 of `PLAN.md`. The birthdays API works; the web page still only shows a title.

## Parts

- **Database:** Postgres 17 in Docker, reachable only from this machine. It holds three databases: `birthdays` (real data), `birthdays_test` (pytest) and `birthdays_e2e` (Playwright). `docker/init.sql` creates the last two when the volume is first created.
- **Backend:** FastAPI in `app/`, on port 8010. All routes are under `/api`. `GET /api/health` checks that the API can reach the database.
- **Migrations:** Alembic, using the same database address as the app.
- **Frontend:** React + Vite in `frontend/`, on port 5173. In development, Vite forwards `/api` requests to the backend.

## Passcode

Every route except `/api/health` needs the header `Authorization: Bearer <APP_PASSCODE>`, otherwise it returns 401.

## Birthdays API

- `POST /api/people`, `GET /api/people`, and `GET`, `PATCH`, `DELETE /api/people/{id}`. `PATCH` changes only the fields sent. Impossible or future birth dates return 422.
- `GET /api/people/upcoming?days=30` lists birthdays from today, soonest first, with days until and age turning (empty when the year is unknown). Feb 29 birthdays fall on Feb 28 in non-leap years.
- Reminders default to on, one day before.

## Configuration

`app/config.py` reads settings from environment variables, then `.env`, then defaults. The app does not start without `APP_PASSCODE`.

## Tests

- **pytest:** wipes and migrates `birthdays_test` at the start of each run, and empties its tables before each test.
- **Vitest:** component tests next to the code in `frontend/src/`.
- **Playwright:** starts its own backend (8011) and frontend (5174), so it does not disturb running dev servers. Uses a phone-sized screen.
