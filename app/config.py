from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # hide_input_in_errors keeps secrets out of startup error messages
    model_config = SettingsConfigDict(env_file=".env", extra="ignore", hide_input_in_errors=True)

    database_url: str = "postgresql+psycopg://birthdays:birthdays@localhost:5432/birthdays"
    app_passcode: str = Field(min_length=1)


settings = Settings()
