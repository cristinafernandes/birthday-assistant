# Birthdays App

Saves birthdays, shows the upcoming ones on a list and a calendar, sends reminders as notifications, and has an assistant you can type or speak to. Runs on one computer and is used from a phone or browser. One passcode, no accounts.

## Setup (once)

Requires Docker, uv and Node. From this folder:

```
cp .env.example .env                 # then set APP_PASSCODE, and OPENROUTER_API_KEY for the assistant
uv run python -m app.vapid >> .env   # keys for notifications
uv sync
npm install
npx playwright install chromium      # for the browser tests
```

The assistant uses [OpenRouter](https://openrouter.ai); without a key, everything else still works.

## Run

```
docker compose up -d --wait db
uv run alembic upgrade head
uv run uvicorn app.main:app --reload --port 8010
npm run dev                          # in a second terminal, for working on the app
```

Open http://localhost:5173. Reminder time and how long chat messages are kept are under Settings (the gear on Upcoming).

## Use it on a phone

Phones only allow the microphone and notifications over HTTPS. [Tailscale](https://tailscale.com) (free for personal use) gives the computer a private HTTPS address that only your own devices can open.

1. Install Tailscale on the computer and the phone, and sign in to the same account on both.
2. In the Tailscale admin console, under DNS, turn on MagicDNS and HTTPS certificates. The computer's Tailscale name becomes part of a public certificate record, so give it a neutral name first.
3. On the computer, build the app and share it with your devices:
   ```
   npm run build
   tailscale serve --bg 8010
   ```
   `tailscale serve status` shows the address; `tailscale serve --https=443 off` stops sharing it.
4. On the phone, open the address in Chrome, enter the passcode, and choose Add to Home screen. Long-press the icon for the Talk shortcut, which can also be placed on the home screen on its own. Tap the bell on Upcoming to get notifications.

Run `npm run build` again after changing the app. The computer must be on and awake for the app to work and for reminders to go out.

## Test

```
uv run pytest
npm test
npm run test:e2e
uv run pytest -m live   # optional: one real call to OpenRouter, with made-up data
```

The first spoken message downloads the speech-to-text model (about 500 MB). See `HOW_IT_WORKS.md` for how it fits together.
