# How it works

Birthdays can be added, edited, deleted, searched, labelled and browsed, as a list or on a calendar, by hand or by typing or speaking to the assistant. Reminders show in the app and arrive as notifications on devices that turned them on. It can be installed on a phone's home screen, with a Talk shortcut that opens straight into listening.

## Parts

- **Running it:** `docker compose up -d` starts two services, `db` and `app`, both with `restart: unless-stopped`, so they come back whenever Docker starts. The `app` image (`Dockerfile`) builds the frontend, installs the backend with uv, runs as a non-root user, applies migrations on start, and has a health check on `/api/health`. It reads `.env` for the passcode and keys, reaches the database as `db`, is published on 127.0.0.1:8010 only, and keeps the speech-to-text model in the `models` volume. For development, `db` runs alone and the backend and Vite run outside Docker.
- **Database:** Postgres 17 in Docker, reachable only from this machine. It holds three databases: `birthdays` (real data), `birthdays_test` (pytest) and `birthdays_e2e` (Playwright). `docker/init.sql` creates the last two when the volume is first created.
- **Backend:** FastAPI in `app/`, on port 8010 (in Docker or with `uv run uvicorn`). All routes are under `/api`. `GET /api/health` checks that the API can reach the database.
- **Migrations:** Alembic, using the same database address as the app.
- **Frontend:** React + Vite in `frontend/`, on port 5173. In development, Vite forwards `/api` requests to the backend. Once built (`npm run build`), the backend also serves it (`app/frontend.py`): files as they are, and the app for every other address that is not under `/api`, so one address serves everything.
- **Phone access:** Tailscale (`tailscale serve`) gives the computer a private HTTPS address that only devices signed in to the same Tailscale account can open. The passcode still applies.

## Passcode

Every route except `/api/health` needs the header `Authorization: Bearer <APP_PASSCODE>`, otherwise it returns 401. The app asks for the passcode once per device and keeps it in the browser's local storage. If the backend later rejects it, the app asks again.

After 10 wrong passcodes from one address within 15 minutes, that address gets 429 with `Retry-After` on every private route, whatever passcode it sends, until the oldest of those tries is 15 minutes old (`app/auth.py`, kept in memory). The passcode screen then asks to wait 15 minutes. The address is the connection's: in Docker, every device appears as the Docker network's gateway, so the limit is shared.

## Birthdays API

- `POST /api/people`, `GET /api/people`, and `GET`, `PATCH`, `DELETE /api/people/{id}`. `PATCH` changes only the fields sent. Impossible or future birth dates return 422.
- `GET /api/people/upcoming?days=30` lists birthdays from today, soonest first, with days until and age turning (empty when the year is unknown). Feb 29 birthdays fall on Feb 28 in non-leap years.
- Reminders default to on, one day before.

## Labels

Every person has one label. Each label has a name and a colour, stored as `#rrggbb`. No two labels share a colour. The user's saved colours live in the `color` table (`/api/colors`), which starts with ten soft colours that suit the app (`NAMES` in `frontend/src/labels.tsx` gives them names). Pickers offer only saved colours no other label uses. **+** opens the app's colour picker (`react-colorful`) with its own Add colour and Cancel buttons; the **×** on a colour removes it from the list, without changing labels that use it. Calendar day numbers switch between dark and white text to stay readable.

- `GET`, `POST /api/labels` and `PATCH`, `DELETE /api/labels/{id}`. `PATCH` changes the name, the colour or both. Names are unique, ignoring case.
- The migration creates seven default labels. `Other` is used when no label is chosen and cannot be renamed or removed. Removing any other label moves its people to `Other`.

## Screens

- **Upcoming** (`/`): everyone's next birthday over the coming year, soonest first. The nearest date is highlighted in one card, listing everyone who shares it. Later birthdays are grouped the same way, one card per date: 5 at first, then 5 more each time the down arrow under the faded next card is tapped. People are shown with their initials on their label's colour.
- **Calendar** (`/calendar`): one month, or the whole year as twelve small months (Month/Year switch). Days with birthdays take their label's colour, or are split between several. Tapping one lists its people; tapping it again, an empty day or anywhere outside the calendar clears it. Tapping a label in the legend fades the other days and lists that label's birthdays for the month or year shown; it stays when changing month, and clears the same ways. A birthday is not shown for years before the person was born.
- **Talk** (`/listen`): starts recording as soon as it opens, sends when tapped, and shows what was heard and the reply. The manifest's Talk shortcut opens it; it falls back to a button if recording cannot start, and to typing if the microphone is blocked.
- **Assistant** (`/assistant`): a chat. Type, or tap the microphone, speak, and tap again to send.
- **People** (`/people`): everyone by name, with a search that ignores case and accents.
- **Add and edit** (`/people/new`, `/people/{id}`): one shared form that checks input before saving. It has no notes field; notes the assistant saved are kept when a person is edited. The date can be typed as one run of digits (`12051990`): the cursor moves from day to month to year by itself. Deleting asks for confirmation.
- **Settings** (`/settings`, linked from People and Assistant): how long assistant messages are kept.
- **Labels** (`/labels`, linked from Calendar and People): create, rename, recolour and remove labels. Renaming or removing one that people have first warns how many are affected; otherwise it happens straight away.

Light and dark follow the device setting. The interface is in English. Dates follow the browser's language when it is a kind of English ("May 12" in the US, "12 May" in the UK), and British English otherwise (`frontend/src/dates.ts`). Weeks start on Monday, and notification text is written on the server in British English.

## Assistant

`POST /api/chat` takes one message (`{"message": "..."}`) and returns `{"reply": "..."}`. Both are kept in `chat_message`, so the history is the same on every device. The assistant is sent the last 20 messages, however old, but none from before the last **New conversation** (`conversation_started_at` in `setting`).

`GET /api/chat/history` returns everything kept; the Assistant screen shows it with a divider for each day and where the current conversation starts. `POST /api/chat/new` starts a new conversation without deleting anything; `DELETE /api/chat/history` deletes all messages (after confirmation in the app). The morning job deletes messages older than the **Keep messages for** setting (default 30 days).

`app/agent.py` sends the conversation to a language model through OpenRouter (model in `OPENROUTER_MODEL`, default `anthropic/claude-haiku-5.5`), with five tools: `find_people`, `list_upcoming`, `add_person`, `update_person` and `delete_person`. The model chooses which to call; the backend runs them against the database with the same validation as the API, and sends back the result or the error so the model can explain or retry. This repeats until the model answers in words, at most 8 times. The instructions tell it to ask when unsure and to confirm before deleting.

Every request asks OpenRouter to use only providers that do not keep or train on the data (`provider.data_collection: "deny"`). What leaves the computer: the typed or transcribed messages, today's date, the label names, and the details of the people the model looks up.

`POST /api/chat/voice` takes a recording (`audio`) and answers it like a typed message. `app/transcribe.py` turns it into text on this machine with faster-whisper (model in `WHISPER_MODEL`, default `small`, downloaded once on first use); the audio never leaves the computer. Silence gets "I didn't catch that" without calling the model or keeping anything.

Without `OPENROUTER_API_KEY` the assistant answers 503 and the rest of the app works as usual.

## Reminders

A person's reminder applies from `reminder_days_before` days before their next birthday until the birthday itself (`app/reminders.py`). `GET /api/reminders/today` lists everyone whose reminder applies today, for the banner on Upcoming. The banner's × hides it on that device until the next day, or until a new reminder appears (`frontend/src/ReminderBanner.tsx`, in local storage).

`reminders.check` sends each due reminder once per birthday, recording the day in `person.last_reminded_on`. It runs:
- every day at the time set in Settings (default 09:00), with APScheduler inside the API process. Changing it moves the job at once. If the computer is asleep then, it runs once when it wakes;
- once when the API starts, to catch up on anything missed while it was off;
- after a person is saved or changed, in the app or by the assistant, so a reminder that is already due goes out straight away.

A reminder that cannot be delivered to any device is tried again at the next check, until the birthday has passed. Reminders only go out while the computer is on.

## Notifications

Web push (`app/push.py`): each device that taps the bell button (**Off** / **On**) at the top of Upcoming is saved in `push_subscription`, and every reminder goes to all of them. A device the push service reports as gone is removed. Turning notifications on also runs the check, so reminders that were waiting for a device go out straight away. The service worker (`frontend/public/sw.js`) shows the notification and opens the app when it is tapped.

Notifications need VAPID keys in `.env` (`uv run python -m app.vapid >> .env`). They pass through the browser maker's push service (Google for Chrome) encrypted: it sees that a notification was sent, not its text. The contact the app gives push services is a placeholder, not the user's.

A phone only allows notifications on an HTTPS address, so on the phone they need the Tailscale address. Checked by hand on an Android phone with Chrome over Tailscale (December 2026): the app installs to the home screen, the Talk shortcut listens, the assistant answers, and reminders arrive as notifications.

## Settings

Things the user changes in the app live in the `setting` table (`app/app_settings.py`, `GET` and `PATCH /api/settings`), unlike `.env`, which is for setup. For now: how many days chat messages are kept (1 to 365) and the time reminders are sent. The Settings screen opens from the gear at the top of Upcoming, and from the Assistant screen.

## Configuration

`app/config.py` reads settings from environment variables, then `.env`, then defaults. The app does not start without `APP_PASSCODE`.

## Tests

- **pytest:** checks that the models match the migrations, wipes and migrates `birthdays_test` at the start of each run, and empties its tables before each test.
- **Vitest:** component tests next to the code in `frontend/src/`.
- **Reminders:** pytest replaces the push services with one that decrypts what it receives (`tests/test_reminders.py`). Playwright replaces the browser's subscribe step with one pointing at `e2e/helpers/fake_services.py`, which counts what arrives.
- **Assistant:** pytest replaces OpenRouter with scripted answers through the `openai` client's HTTP layer (`tests/test_chat.py`); Playwright uses `e2e/helpers/fake_services.py`, which understands a few fixed phrases. Neither calls the real service. `uv run pytest -m live` runs one test against the real OpenRouter with made-up data, only when asked. Voice tests run the real speech-to-text on `tests/fixtures/add-ana.wav`, which Playwright also plays as the browser's microphone.
- **CI:** `.github/workflows/ci.yml` runs all three suites on every push and pull request, with Postgres from `docker compose`, and caches the speech model and Playwright's browser.
- **Playwright:** builds the frontend and serves it on 5174 with its own backend on 8011, so it does not disturb running dev servers. `e2e/helpers/seed.ts` sets up data through the API. Uses a phone-sized screen with British English dates; `e2e/dates.spec.ts` checks American English.
