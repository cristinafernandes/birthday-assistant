# Contributing

Thank you for helping. Bug reports, fixes and small improvements are welcome. For a new feature, please open an issue first to agree on it: the app aims to stay small and simple.

## Set up

Requires Docker, [uv](https://docs.astral.sh/uv/) and Node 24.

```
cp .env.example .env                 # set APP_PASSCODE
uv run python -m app.vapid >> .env   # keys for notifications
uv sync
npm install
npx playwright install chromium
docker compose up -d --wait db
uv run alembic upgrade head
uv run uvicorn app.main:app --reload --port 8010
npm run dev                          # in a second terminal; open http://localhost:5173
```

If the Docker `app` service is running, stop it first (`docker compose stop app`): it uses port 8010.

## Rules

- Every change comes with automated tests: pytest in `tests/` for the backend, Vitest next to the code in `frontend/src/`, Playwright in `e2e/` for anything a user does.
- A bug fix starts with a test that fails because of the bug.
- Test behaviour through public interfaces. In Playwright, use roles, labels or `data-testid`, never CSS paths or fixed waits, and set up data with `e2e/helpers/seed.ts`.
- Do not delete, skip or weaken an existing test to make it pass; if one seems wrong, say so in the pull request.
- Tests never call real outside services. Test data and screenshots use made-up names.
- Keep it simple: popular libraries, no speculative features, no emojis.
- Nothing new may send personal data off the computer without discussion first; if agreed, it goes in PRIVACY.md.
- Update HOW_IT_WORKS.md when behaviour or architecture changes, and README.md when commands change.

## Before opening a pull request

All three suites must pass:

```
uv run pytest
npm test
npm run test:e2e
```

CI runs the same on every push and pull request.

## Security problems

Do not open an issue; see SECURITY.md.
