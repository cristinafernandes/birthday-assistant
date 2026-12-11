# How it works

Current state: phases 1-3 of `PLAN.md`. Birthdays can be added, edited, deleted, searched and browsed in the app. The assistant and reminder delivery are not built yet.

## Parts

- **Database:** Postgres 17 in Docker, reachable only from this machine. It holds three databases: `birthdays` (real data), `birthdays_test` (pytest) and `birthdays_e2e` (Playwright). `docker/init.sql` creates the last two when the volume is first created.
- **Backend:** FastAPI in `app/`, on port 8010. All routes are under `/api`. `GET /api/health` checks that the API can reach the database.
- **Migrations:** Alembic, using the same database address as the app.
- **Frontend:** React + Vite in `frontend/`, on port 5173. In development, Vite forwards `/api` requests to the backend.

## Passcode

Every route except `/api/health` needs the header `Authorization: Bearer <APP_PASSCODE>`, otherwise it returns 401. The app asks for the passcode once per device and keeps it in the browser's local storage. If the backend later rejects it, the app asks again.

## Birthdays API

- `POST /api/people`, `GET /api/people`, and `GET`, `PATCH`, `DELETE /api/people/{id}`. `PATCH` changes only the fields sent. Impossible or future birth dates return 422.
- `GET /api/people/upcoming?days=30` lists birthdays from today, soonest first, with days until and age turning (empty when the year is unknown). Feb 29 birthdays fall on Feb 28 in non-leap years.
- Reminders default to on, one day before.

## Screens

- **Upcoming** (`/`): everyone's next birthday over the coming year, soonest first. The nearest one is highlighted.
- **People** (`/people`): everyone by name, with a search that ignores case and accents.
- **Add and edit** (`/people/new`, `/people/{id}`): one shared form that checks input before saving. The date can be typed as one run of digits (`12051990`): the cursor moves from day to month to year by itself. Deleting asks for confirmation.

Light and dark follow the device setting.

## Configuration

`app/config.py` reads settings from environment variables, then `.env`, then defaults. The app does not start without `APP_PASSCODE`.

## Tests

- **pytest:** wipes and migrates `birthdays_test` at the start of each run, and empties its tables before each test.
- **Vitest:** component tests next to the code in `frontend/src/`.
- **Playwright:** builds the frontend and serves it on 5174 with its own backend on 8011, so it does not disturb running dev servers. `e2e/helpers/seed.ts` sets up data through the API. Uses a phone-sized screen.
