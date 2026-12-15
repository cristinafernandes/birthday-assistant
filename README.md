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

## Use it on your phone

The phone reaches the laptop privately with [Tailscale](https://tailscale.com) (free for personal use), over HTTPS, which phones need for the microphone and notifications.

1. Install Tailscale on the laptop and the phone, and sign in to the same account on both.
2. In the Tailscale admin console, under DNS, turn on MagicDNS and HTTPS certificates.
3. On the laptop, build the app and serve it from the backend:
   ```
   npm run build
   uv run uvicorn app.main:app --port 8010
   tailscale serve --bg 8010
   ```
4. Open the `https://….ts.net` address that `tailscale serve` prints on the phone, enter the passcode, and choose Add to Home screen. Long-press the icon for the Talk shortcut, which can be dragged to the home screen on its own.

Run `npm run build` again after changing the app. The laptop must be on and awake.

## Test

```
uv run pytest
npm test
npm run test:e2e
uv run pytest -m live   # optional: one real call to OpenRouter
```

The first spoken message downloads the speech-to-text model (about 500 MB).
