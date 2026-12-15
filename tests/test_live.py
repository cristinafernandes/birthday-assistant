"""Talks to the real OpenRouter with made-up data. Runs only on request: `uv run pytest -m live`."""

import os

import pytest
from dotenv import dotenv_values

pytestmark = pytest.mark.live


def test_the_real_assistant_adds_and_finds_a_birthday(client, monkeypatch):
    from app.config import settings

    key = os.environ.get("LIVE_OPENROUTER_API_KEY") or dotenv_values(".env").get("OPENROUTER_API_KEY")
    if not key:
        pytest.skip("No OpenRouter key in .env")
    monkeypatch.setattr(settings, "openrouter_api_key", key)
    monkeypatch.setattr(settings, "openrouter_base_url", "https://openrouter.ai/api/v1")

    added = client.post("/api/chat", json={"messages": [
        {"role": "user", "content": "Add Test Person, born 1 January 2000, label Friends."},
    ]})
    assert added.status_code == 200, added.text
    [person] = client.get("/api/people").json()
    assert (person["name"], person["birth_day"], person["birth_month"]) == ("Test Person", 1, 1)
    assert person["label"]["name"] == "Friends"

    asked = client.post("/api/chat", json={"messages": [
        {"role": "user", "content": "When is Test Person's birthday?"},
    ]})
    assert "1" in asked.json()["reply"] and "Jan" in asked.json()["reply"]
