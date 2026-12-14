# How it works

Current state: phases 1-4 of `PLAN.md`. Birthdays can be added, edited, deleted, searched, labelled and browsed, as a list or on a calendar. The assistant and reminder delivery are not built yet.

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

## Labels

Every person has one label. Each label has a name and a colour, stored as `#rrggbb`. No two labels share a colour. The user's saved colours live in the `color` table (`/api/colors`), which starts with ten soft colours that suit the app (`NAMES` in `frontend/src/labels.tsx` gives them names). Pickers offer only saved colours no other label uses. **+** opens the app's colour picker (`react-colorful`) with its own Add colour and Cancel buttons; the **×** on a colour removes it from the list, without changing labels that use it. Calendar day numbers switch between dark and white text to stay readable.

- `GET`, `POST /api/labels` and `PATCH`, `DELETE /api/labels/{id}`. `PATCH` changes the name, the colour or both. Names are unique, ignoring case.
- The migration creates seven default labels. `Other` is used when no label is chosen and cannot be renamed or removed. Removing any other label moves its people to `Other`.

## Screens

- **Upcoming** (`/`): everyone's next birthday over the coming year, soonest first. The nearest date is highlighted in one card, listing everyone who shares it. Later birthdays are grouped the same way, one card per date. People are shown with their initials on their label's colour.
- **Calendar** (`/calendar`): one month at a time. Days with birthdays take their label's colour, or are split between several. Tapping one lists its people. A birthday is not shown for years before the person was born.
- **People** (`/people`): everyone by name, with a search that ignores case and accents.
- **Add and edit** (`/people/new`, `/people/{id}`): one shared form that checks input before saving. The date can be typed as one run of digits (`12051990`): the cursor moves from day to month to year by itself. Deleting asks for confirmation.
- **Labels** (`/labels`, linked from Calendar and People): create, rename, recolour and remove labels. Renaming or removing one that people have first warns how many are affected; otherwise it happens straight away.

Light and dark follow the device setting.

## Configuration

`app/config.py` reads settings from environment variables, then `.env`, then defaults. The app does not start without `APP_PASSCODE`.

## Tests

- **pytest:** wipes and migrates `birthdays_test` at the start of each run, and empties its tables before each test.
- **Vitest:** component tests next to the code in `frontend/src/`.
- **Playwright:** builds the frontend and serves it on 5174 with its own backend on 8011, so it does not disturb running dev servers. `e2e/helpers/seed.ts` sets up data through the API. Uses a phone-sized screen.
