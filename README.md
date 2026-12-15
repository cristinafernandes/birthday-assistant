# Birthdays App

Saves birthdays, reminds you of upcoming ones, and answers questions about them.

## Setup (once)

Requires Docker, uv and Node.

```
cp .env.example .env    # then set APP_PASSCODE, and OPENROUTER_API_KEY for the assistant
uv run python -m app.vapid >> .env   # keys for notifications
uv sync
npm install
npx playwright install chromium
```

## Run

```
docker compose up -d --wait db
uv run alembic upgrade head
uv run uvicorn app.main:app --reload --port 8010
npm run dev             # in a second terminal
```

Open http://localhost:5173.

## Test

```
uv run pytest
npm test
npm run test:e2e
uv run pytest -m live   # optional: one real call to OpenRouter
```

The first spoken message downloads the speech-to-text model (about 500 MB).
