# Plan

MVP of the Birthdays App: save birthdays, see upcoming ones, optional reminders, and an assistant the user can type or speak to, including from a one-tap home-screen button.

## Stack

- Postgres 17 in Docker (`docker compose`)
- Backend: Python, uv, FastAPI, SQLAlchemy 2 + psycopg 3, Alembic migrations, pytest
- Speech-to-text: faster-whisper running locally in the backend (audio never leaves the app)
- Agent: OpenAI Python SDK pointed at OpenRouter, using tool calling. Every request sets `provider: {data_collection: "deny"}`
- Frontend: React + Vite + React Router + TypeScript, unit tests with Vitest
- Push: Web Push with VAPID keys (pywebpush) and a service worker
- E2E: Playwright against the web app, with its own database
- Phone access: Tailscale (private network with HTTPS); FastAPI serves the built frontend, so the API (under `/api`) and app share one address

## Layout

```
app/            FastAPI backend (models, routes, agent, transcription, reminders, push)
alembic/        migrations
tests/          pytest suite (runs against a separate test database)
frontend/       React app
e2e/            Playwright tests, helpers/seed.ts
docker-compose.yml
pyproject.toml  uv project
package.json    root scripts: test, test:e2e
```

## Data model

`person`: id, name, birth_day, birth_month, birth_year (nullable, year often unknown), notes (nullable), label_id, reminder_enabled (bool), reminder_days_before (int, default 1), last_reminded_on (date, nullable), created_at.

`label`: id, name (unique), colour (`#rrggbb`, unique).

`color`: id, hex (unique). The user's saved colours.

`push_subscription`: id, endpoint (unique), p256dh, auth, created_at.

`chat_message`: id, role, content, created_at. `setting`: name, value.

"Upcoming" is computed from day/month relative to today. Feb 29 birthdays fall on Feb 28 in non-leap years.

## Decisions made

- **Web app only:** works on Android and iPhone at no cost. Personal use, no commercialization.
- **Runs on the laptop:** the app and reminders work only while it is on and awake. Late reminders are sent when it wakes.
- **Access:** Tailscale plus a single passcode, sent with every API request.
- **No WhatsApp in the MVP:** replaced by a home-screen button that opens the app in listening mode.
- **Voice input:** the app records audio with the browser's MediaRecorder and uploads it; the backend transcribes it locally with faster-whisper and passes the text to the agent.
- **Reminder delivery:** in-app banner plus web push. Push payloads are encrypted but pass through the browser vendor's push service (Apple, Google or Mozilla), so they contain only the reminder text.

## Phase 1 - Scaffolding

- [x] `.gitignore` covers `.env`, `.venv`, `__pycache__`, `node_modules`, frontend build output, Playwright reports
- [x] `.env.example` lists every required variable (no values); `.env` is never committed
- [x] `docker-compose.yml` with a `db` service; `docker compose up -d db` starts Postgres with a health check
- [x] uv project with FastAPI, SQLAlchemy, psycopg, Alembic, openai, pytest, httpx
- [x] `GET /api/health` returns 200; `uv run uvicorn app.main:app --reload --port 8010` starts the API (port 8000 is used by another project)
- [x] pytest uses a separate `birthdays_test` database, rebuilt per test session; `uv run pytest` passes
- [x] React + Vite app in `frontend/`; `npm run dev` serves a placeholder page and proxies `/api` to the backend
- [x] Root `package.json` with `npm test` (frontend Vitest) and `npm run test:e2e` (Playwright); one smoke test of each passes
- [x] Minimal README with setup and run commands; HOW_IT_WORKS.md created

## Phase 2 - Birthdays API and passcode

All routes below are under `/api`.

- [x] Passcode read from `.env`; every route except `/api/health` returns 401 without it
- [x] Alembic migration creates `person`; `uv run alembic upgrade head` applies cleanly
- [x] `POST /people`, `GET /people`, `GET /people/{id}`, `PATCH /people/{id}`, `DELETE /people/{id}`
- [x] `GET /people/upcoming?days=30` returns people sorted by next birthday, with days until and age turning (when year known)
- [x] Invalid dates (e.g. Feb 30, month 13) rejected with 422
- [x] Tests cover CRUD, upcoming ordering across the year boundary (Dec to Jan), Feb 29 in leap and non-leap years, unknown year, invalid input, missing and wrong passcode
- [x] `uv run pytest` passes

## Phase 3 - Frontend: manual flows

- [x] Passcode screen: asked once per device, then remembered; wrong passcode shows an error
- [x] Home screen: upcoming birthdays list (name, date, days until, age turning), empty state
- [x] All-people screen with search by name
- [x] Add and edit form: name, day, month, optional year, notes, reminder toggle and days before; validation messages
- [x] Delete with confirmation
- [x] Clean, consistent visual design (spacing, typography, colours) that works on mobile and desktop widths
- [x] Interactive elements have accessible labels or `data-testid`s
- [x] `e2e/helpers/seed.ts` resets and seeds the database through the API
- [x] Playwright: passcode, add, edit, delete, search, upcoming order, validation error
- [x] `npm test`, `npm run test:e2e`, `uv run pytest` pass

## Phase 4 - Labels and calendar

Default labels: Family, Close friends, Friends, Work colleagues, School and university, Neighbours, Other. One per person; existing people become Other. The user can create, rename and remove labels and choose their colours: the app suggests a palette, offers only colours no other label uses, and keeps a saved list of colours the user can add to (as many as they like) and remove from. Two labels cannot share a colour; removing a colour from the list does not change labels using it. Removing a label moves its people to Other, which cannot be removed.

- [x] `label` table and `person.label_id` added with a migration that creates the default labels
- [x] `GET`, `POST /api/labels` and `PATCH`, `DELETE /api/labels/{id}`; duplicate names and colours outside the palette are rejected
- [x] Person API accepts and returns the label and rejects unknown ones
- [x] Manage labels screen: create, change colour, and remove with confirmation that says how many people move to Other
- [x] Label picker on the add and edit form; each label has its own colour, shown next to people in the lists
- [x] Calendar screen: one month at a time, with previous, next and today; linked from the navigation
- [x] Days with birthdays are filled with their label's colour; other days stay plain; today is marked
- [x] A day shared by several labels is split between their colours
- [x] Tapping a day lists its people; a legend explains the colours, so colour is never the only cue
- [x] Palette colours are easy to tell apart and readable in light and dark mode
- [x] Feb 29 birthdays show on Feb 28 in non-leap years
- [x] Tests: label API, including removing a label in use and protecting Other; calendar month layout, shared days, leap years, year boundary. Playwright: create, recolour and remove a label; choose a label, see its colour on the right day, change month, open a day
- [x] Rename labels from the Manage labels screen; the new name applies to everyone with that label. Empty and duplicate names are rejected; Other cannot be renamed
- [x] Renaming or removing a label that people have shows a warning with how many are affected. The removal warning says they move to Other and offers renaming instead. No warning when nobody has the label
- [x] Renaming and the warnings are covered by API and Playwright tests
- [x] The colour picker offers only colours no other label uses, plus a way to add any colour; two labels cannot share a colour (API and Playwright tests)
- [x] Saved colours: `color` table seeded with the ten suggested ones; `GET`, `POST /api/colors`, `DELETE /api/colors/{id}`. In the picker, + opens a colour chooser with an Add colour button, and each colour has an x to remove it (API and Playwright tests)
- [x] Removal warning reads: "Are you sure you want to remove this label? X people will be relabelled as \"Other\" if you proceed."
- [x] All suites pass

## Phase 5 - Assistant agent

- [x] Agent tools: `add_person`, `update_person`, `find_people` (by name), `list_upcoming`, `delete_person`. The LLM chooses which to call; the backend executes them against the DB
- [x] `POST /chat` takes a message plus short conversation history and returns the reply
- [x] Ambiguity handled by the model asking a follow-up question (e.g. two people named Ana)
- [x] The assistant asks for confirmation before deleting anyone
- [x] OpenRouter API key and model name read from `.env`; `data_collection: "deny"` on every request (asserted in a test)
- [x] Tests stub the LLM at the HTTP boundary: a scripted tool call results in the correct DB change or query result; the real tools are exercised
- [x] One optional live test against OpenRouter, run only when explicitly requested
- [x] `POST /chat/voice` accepts an audio upload, transcribes it locally with faster-whisper, and runs it through the agent
- [x] Transcription tested with a short committed audio fixture
- [x] Chat screen in the app with text input and a record button
- [x] Playwright: chat adds a birthday that then appears in the upcoming list (LLM stubbed in e2e mode)
- [x] All suites pass

## Phase 6 - Reminders and web push

- [x] Scheduled job (APScheduler, inside the API process) runs daily at 09:00 (configurable), when the app starts, and after a person is added or changed; it catches up if the laptop was asleep (until the birthday itself)
- [x] `last_reminded_on` ensures each reminder is sent once per birthday
- [x] `GET /reminders/today` returns due reminders; the home screen shows them as a banner
- [x] VAPID keys read from `.env`; generation command documented in README
- [x] Web app manifest and service worker; a "Turn on notifications" button asks permission and saves the subscription
- [x] `POST /push/subscriptions` and `DELETE /push/subscriptions` add and remove a subscription
- [x] The job sends each due reminder to every subscription; subscriptions the push service reports as gone (404/410) are removed
- [x] Tests with a fixed "today": due, not due, disabled, days_before = 0, year boundary, no duplicates, late catch-up
- [x] Push tests (push service stubbed at the HTTP boundary): reminder sent, gone subscription removed
- [x] Playwright: a seeded due reminder shows on the home screen; turning notifications on saves a subscription
- [x] All suites pass

## Phase 7 - Chat history and settings

The conversation is kept in the database, so it survives closing the tab and is the same on every device. Voice messages are kept only as text.

- [x] `chat_message` table (role, content, created_at); `POST /chat` and `/chat/voice` save the user's message and the reply, and read the context from the database instead of the browser
- [x] The assistant gets the last 20 messages since the last New conversation, however long ago, so a correction like "no, Ana Silva" works hours later
- [x] `GET /chat/history` returns the kept messages; the Assistant screen shows them, with a date between days
- [x] New conversation starts a fresh context without deleting history; Clear history deletes all messages, after confirmation
- [x] `setting` table with chat history days (default 30); a Settings screen to change it
- [x] The daily 09:00 check also deletes messages older than the setting
- [x] Tests: saving, context limits (20 messages, 2 hours, after New conversation), deletion after the set days, settings validation. Playwright: history stays after reload, New conversation, Clear history, changing the setting
- [x] All suites pass

## Phase 8 - Home-screen listening button

- [x] `/listen` page starts recording on open; if the browser requires a tap, a large mic button starts it
- [x] Recording stops on tap, goes to `POST /chat/voice`, and the transcript and reply are shown
- [x] Microphone permission denied shows a clear message with a link to the text chat
- [x] Manifest lets the app be installed to the home screen, with a "Talk to assistant" icon or shortcut opening `/listen`
- [x] Playwright with a fake microphone: open `/listen`, record, see the reply; permission denied
- [x] FastAPI serves the built frontend; Tailscale setup steps in README
- [ ] Manual check on a real phone over Tailscale: one-tap listening and a received push notification, documented in HOW_IT_WORKS.md
- [ ] All suites pass

## Phase 9 - Calendar: clearing, label highlights and year view

- [ ] Tapping the selected day again, or anywhere outside the calendar, clears the list of birthdays shown
- [ ] Tapping a label in the legend highlights the days with that label (other days fade) and lists everyone with that label in the month shown; changing month keeps the label; tapping it again, or outside, clears it
- [ ] Month or year view: a switch shows either one month or the whole year as twelve small months, with the same colours. In the year view, a picked label lists its birthdays for the whole year, and tapping a day lists its people
- [ ] Selections are announced to screen readers (pressed state on days and labels)
- [ ] Playwright: tap a day twice, tap outside, pick a label, change month with a label picked, clear it, switch to the year view and back
- [ ] All suites pass

## Phase 10 - Integration and hand-off

- [ ] Full Playwright run across all flows against a fresh database; defects fixed with a failing test first
- [ ] `uv run pytest`, `npm test`, `npm run test:e2e` all pass
- [ ] README and HOW_IT_WORKS.md describe the current system
- [ ] Database, API and frontend running locally and ready to use
