from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # hide_input_in_errors keeps secrets out of startup error messages
    # env_ignore_empty: a setting left empty in .env (such as "OPENROUTER_MODEL=") uses its default
    model_config = SettingsConfigDict(
        env_file=".env", extra="ignore", hide_input_in_errors=True, env_ignore_empty=True
    )

    database_url: str = "postgresql+psycopg://birthdays:birthdays@localhost:5432/birthdays"
    app_passcode: str = Field(min_length=1)

    # The assistant. Without a key the rest of the app still works.
    openrouter_api_key: str = ""
    openrouter_model: str = "anthropic/claude-haiku-5.5"
    openrouter_base_url: str = "https://openrouter.ai/api/v1"

    # Speech-to-text runs on this machine; the model is downloaded once on first use.
    whisper_model: str = "small"

    # The built app, served by the API when it exists (`npm run build`).
    frontend_dist: str = "frontend/dist"

    # Reminders are checked every day at this time (24-hour clock, this machine's time zone).
    reminder_time: str = Field(default="09:00", pattern=r"^([01]\d|2[0-3]):[0-5]\d$")

    # Web push. Generate with `uv run python -m app.vapid >> .env`.
    vapid_private_key: str = ""
    vapid_public_key: str = ""
    # Push services ask for a contact; this placeholder keeps personal details out of every message.
    vapid_contact: str = "mailto:reminders@birthdays-app.invalid"


settings = Settings()
