# Birthdays App

Saves birthdays, reminds you of upcoming ones, and answers questions about them.

## Setup (once)

Requires Docker, uv and Node.

```
cp .env.example .env    # then fill it in (nothing needed until phase 2)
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
```
