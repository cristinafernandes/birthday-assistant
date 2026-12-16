# Security

## Reporting a problem

Please report security problems privately, through GitHub: on this repository's **Security** tab, choose **Report a vulnerability**. Do not open a public issue. You should get a reply within a week.

## Running it safely

Birthdays App is made for one person, on their own computer, reached from their own devices. It has one passcode and no accounts.

- **Keep it private.** By default it only accepts connections from the computer itself. To use it from a phone, use a private network such as [Tailscale](https://tailscale.com) (`tailscale serve`), which only your own devices can reach.
- **Never put it on the public internet without HTTPS**, and think twice before doing so at all. In particular, do not use `tailscale funnel` unless you have read the points below and accept them.
- **Use a strong passcode:** long and not used anywhere else. Anyone who has it can read and change everything. It is sent with every request, so only send it over HTTPS or within the computer.
- **Guessing is slowed down:** after 10 wrong passcodes from one network address within 15 minutes, that address is refused (HTTP 429) until 15 minutes have passed since the first of them. When the app runs in Docker, or behind any proxy, all devices can appear to come from one address, so someone guessing can also lock you out for a while. This limits guessing; it does not replace a strong passcode.
- **Keep `.env` secret.** It holds the passcode, your OpenRouter key and the notification keys. It is never committed.
- **Keep it up to date:** `git pull` then `docker compose up -d --build`.

See PRIVACY.md for what data leaves the computer.
