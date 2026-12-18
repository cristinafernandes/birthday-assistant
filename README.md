# Birthdays App

A small, self-hosted app for remembering birthdays. It shows who is coming up, on a list and a calendar, sends reminders to your phone, and has an assistant you can type or speak to ("Add Marta, born 18 December 1991", "When is Leo's birthday?"). It runs on your own computer and is used from your phone or any browser. One passcode, no accounts, no cloud.

<p>
  <img src="docs/screenshots/upcoming.png" alt="Upcoming birthdays" width="260">
  <img src="docs/screenshots/calendar.png" alt="Calendar coloured by label" width="260">
  <img src="docs/screenshots/assistant.png" alt="Assistant chat" width="260">
</p>

## Features

- Upcoming birthdays, soonest first, with the age each person turns
- A month and year calendar, coloured by label (Family, Friends, Work colleagues and your own)
- Reminders, in the app and as notifications, a chosen number of days before
- An assistant that adds, changes and finds birthdays from typed or spoken messages
- Speech-to-text on your own computer: audio is never sent anywhere
- Installs to a phone's home screen, with a Talk shortcut that opens straight into listening
- Light and dark mode; dates written the way your browser expects

## Quick start

1. Install [Docker Desktop](https://www.docker.com/products/docker-desktop/). In its settings, under General, turn on **Start Docker Desktop when you sign in to your computer**. Without it, the app stops working after the computer restarts, until you open Docker Desktop yourself.
2. Download the app and create its settings file:
   ```
   git clone https://github.com/cristinafernandes/birthday-assistant.git
   cd birthday-assistant
   cp .env.example .env
   ```
   Open `.env` and set `APP_PASSCODE` to a long passcode of your choice. For the assistant, add an [OpenRouter](https://openrouter.ai) key as `OPENROUTER_API_KEY`; without one, everything else still works.
3. Create the keys for notifications, then start it:
   ```
   docker compose build
   docker compose run --rm --no-deps -T app python -m app.vapid >> .env
   docker compose up -d
   ```
4. Open http://localhost:8010 and enter your passcode.

That is all. The app and its database start by themselves whenever Docker does, so there is nothing to run day to day. The first spoken message downloads the speech-to-text model (about 500 MB), once.

To update: `git pull`, then `docker compose up -d --build`. To stop it: `docker compose stop`.

## Use it on your phone

Phones only allow the microphone and notifications on HTTPS addresses. [Tailscale](https://tailscale.com) (free for personal use) gives your computer a private HTTPS address that only your own devices can open.

1. Install Tailscale on the computer and the phone, and sign in to the same account on both.
2. In the Tailscale admin console, under DNS, turn on MagicDNS and HTTPS certificates. The computer's Tailscale name becomes part of a public certificate record, so give it a neutral name first.
3. On the computer, run `tailscale serve --bg 8010` once; it stays on. `tailscale serve status` shows the address.
4. On the phone, open that address in the browser, enter the passcode and add the app to the home screen. Long-press its icon for the Talk shortcut. Tap the bell on Upcoming to get notifications.

The computer must be on and awake for the app to work and for reminders to go out; reminders missed while it was off are sent when it wakes.

## Back up and restore

Your birthdays live in a Docker volume on your computer. To save a copy, run this in the app's folder:

```
docker compose exec -T db pg_dump -U birthdays --clean --if-exists birthdays > birthdays-backup.sql
```

Keep the file somewhere private: it holds everyone's names and birthdays. To restore it, replacing what the app holds now:

```
docker compose stop app
docker compose exec -T db psql -q -U birthdays birthdays < birthdays-backup.sql
docker compose start app
```

## If something is not working

- **The app does not open:** check that Docker Desktop is running, then `docker compose ps` shows `app` and `db` as healthy. `docker compose logs app` shows what went wrong.
- **The phone cannot reach it:** the computer must be on and awake, and Tailscale connected on both devices. Phones can drop the Tailscale connection after a restart or to save battery: open the Tailscale app and connect again. On Android, Settings > VPN > Tailscale > **Always-on VPN** keeps it connected, and setting the Tailscale app's battery use to Unrestricted stops it being switched off.
- **"Too many wrong tries":** after 10 wrong passcodes in 15 minutes, the app refuses all devices for up to 15 minutes. Wait, or run `docker compose restart app`.

## Privacy

Your data stays in a database on your computer, and your voice is transcribed there. Only assistant messages leave it, as text, through OpenRouter, asking for model providers that do not keep or train on them; notifications pass, encrypted, through your browser maker's push service. Details in [PRIVACY.md](PRIVACY.md); safe ways to run it in [SECURITY.md](SECURITY.md).

## Development

Requires Docker, [uv](https://docs.astral.sh/uv/) and Node 24. With `.env` set up as above:

```
uv sync
npm install
npx playwright install chromium
docker compose stop app                            # if running: it uses port 8010
docker compose up -d --wait db
uv run alembic upgrade head
uv run uvicorn app.main:app --reload --port 8010
npm run dev                                        # in a second terminal; open http://localhost:5173
```

Tests:

```
uv run pytest
npm test
npm run test:e2e
uv run pytest -m live   # optional: one real call to OpenRouter, with made-up data
```

See [HOW_IT_WORKS.md](HOW_IT_WORKS.md) for how it fits together and [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

## Licence

MIT. See [LICENSE](LICENSE).
