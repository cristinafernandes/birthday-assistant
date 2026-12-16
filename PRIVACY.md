# Privacy

Birthdays App runs on your own computer. There is no company behind it, no account and no analytics. This page lists everything that leaves the computer, so you can decide what to turn on.

## What stays on your computer

- **The database:** names, birthdays, labels, settings and the assistant's chat history, in Postgres on your computer. Its port only accepts connections from the computer itself.
- **Your voice:** recordings are turned into text on your computer (faster-whisper) and then discarded. Audio is never sent anywhere and never stored.
- **The passcode** and the keys in `.env`.

## What leaves it, and when

### The assistant (only if you set `OPENROUTER_API_KEY`)

Each message you type or say to the assistant is sent, as text, to [OpenRouter](https://openrouter.ai), which passes it to the language model chosen in `OPENROUTER_MODEL`. With it go today's date, your label names, the recent conversation (up to 20 messages since the last New conversation) and the details of any people the model looks up or changes, such as their name, birthday, label and notes.

Every request asks OpenRouter to use only model providers that do not keep or train on the data (`data_collection: "deny"`). OpenRouter's own handling depends on your OpenRouter account's privacy settings; check them before use. Without a key the assistant is switched off and nothing is sent.

### Notifications (only on devices where you turn them on)

Web push notifications pass through the push service of the device's browser maker (Google for Chrome, Apple for Safari, Mozilla for Firefox). The content is encrypted end to end, so the push service sees that a notification was sent to a device and when, but not the text, which is the person's name and the date of their birthday. The contact address the app gives push services is a placeholder, not yours.

### Phone access through Tailscale (only if you set it up)

If you use [Tailscale](https://tailscale.com) to reach the app from your phone, traffic between your devices is encrypted end to end and does not pass through Tailscale in readable form. Tailscale's coordination service does know your account, your devices' names and their network addresses. If you turn on HTTPS certificates, your computer's Tailscale name (for example `my-computer.tail1234.ts.net`) is published in public Certificate Transparency logs, so give the computer a neutral name first.

### Downloads

The speech-to-text model is downloaded once from Hugging Face on the first spoken message. Docker images and code libraries are downloaded when you install or update. These downloads send no personal data, though the servers see your network address.

## Deleting your data

Clear history on the Assistant screen deletes all chat messages. Deleting a person removes them at once. `docker compose down -v` deletes the database and everything in it.
