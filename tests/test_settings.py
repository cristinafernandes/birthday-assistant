import pytest


def test_chat_history_is_kept_30_days_by_default(client):
    assert client.get("/api/settings").json() == {"chat_history_days": 30}


def test_change_the_chat_history_days(client):
    response = client.patch("/api/settings", json={"chat_history_days": 7})

    assert response.json() == {"chat_history_days": 7}
    assert client.get("/api/settings").json() == {"chat_history_days": 7}


@pytest.mark.parametrize("days", [0, -1, 366, "a week", None])
def test_invalid_days_are_refused(client, days):
    assert client.patch("/api/settings", json={"chat_history_days": days}).status_code == 422
    assert client.get("/api/settings").json() == {"chat_history_days": 30}
