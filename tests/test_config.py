from app.config import Settings


def test_settings_left_empty_in_env_use_the_defaults(monkeypatch):
    monkeypatch.setenv("OPENROUTER_MODEL", "")
    monkeypatch.setenv("WHISPER_MODEL", "")

    settings = Settings(_env_file=None)

    assert settings.openrouter_model == "anthropic/claude-haiku-5.5"
    assert settings.whisper_model == "small"
