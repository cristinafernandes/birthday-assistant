import pytest


def test_defaults(client):
    assert client.get("/api/settings").json() == {"chat_history_days": 30, "reminder_time": "09:00"}


def test_change_the_chat_history_days(client):
    response = client.patch("/api/settings", json={"chat_history_days": 7})

    assert response.json() == {"chat_history_days": 7, "reminder_time": "09:00"}
    assert client.get("/api/settings").json()["chat_history_days"] == 7


@pytest.mark.parametrize("days", [0, -1, 366, "a week"])
def test_invalid_days_are_refused(client, days):
    assert client.patch("/api/settings", json={"chat_history_days": days}).status_code == 422
    assert client.get("/api/settings").json()["chat_history_days"] == 30


def test_change_the_reminder_time_only(client):
    client.patch("/api/settings", json={"chat_history_days": 7})

    response = client.patch("/api/settings", json={"reminder_time": "20:15"})

    assert response.json() == {"chat_history_days": 7, "reminder_time": "20:15"}
