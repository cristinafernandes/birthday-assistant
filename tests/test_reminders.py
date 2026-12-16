import base64
import json
from datetime import date

import http_ece
import pytest
import requests
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec

from app import push, reminders
from app.config import settings
from app.main import app


def b64(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def due_today(client):
    return [(p["name"], p["days_until"]) for p in client.get("/api/reminders/today").json()]


# Which reminders apply today


def test_a_reminder_applies_from_its_day_until_the_birthday(client, add_person, set_today):
    add_person("Ana", 12, 5, reminder_days_before=2)

    for today, expected in [(9, []), (10, [("Ana", 2)]), (11, [("Ana", 1)]), (12, [("Ana", 0)]), (13, [])]:
        set_today(2026, 5, today)
        assert due_today(client) == expected, today


def test_zero_days_before_means_on_the_day(client, add_person, set_today):
    add_person("Ana", 12, 5, reminder_days_before=0)

    set_today(2026, 5, 11)
    assert due_today(client) == []
    set_today(2026, 5, 12)
    assert due_today(client) == [("Ana", 0)]


def test_turned_off_reminders_do_not_apply(client, add_person, set_today):
    add_person("Ana", 12, 5, reminder_enabled=False)
    set_today(2026, 5, 12)

    assert due_today(client) == []


def test_across_the_year_boundary(client, add_person, set_today):
    add_person("Ana", 2, 1, reminder_days_before=5)
    set_today(2026, 12, 29)

    assert due_today(client) == [("Ana", 4)]


@pytest.mark.parametrize(("today", "expected"), [((2027, 2, 27), [("Ana", 1)]), ((2028, 2, 28), [("Ana", 1)])])
def test_feb_29(client, add_person, set_today, today, expected):
    add_person("Ana", 29, 2, reminder_days_before=1)
    set_today(*today)

    assert due_today(client) == expected


def test_soonest_first(client, add_person, set_today):
    add_person("Later", 14, 5, reminder_days_before=7)
    add_person("Sooner", 12, 5, reminder_days_before=7)
    set_today(2026, 5, 10)

    assert due_today(client) == [("Sooner", 2), ("Later", 4)]


# Sending


class FakePushService(requests.adapters.BaseAdapter):
    """Answers in place of the browsers' push services and decrypts what it receives."""

    def __init__(self):
        super().__init__()
        self.status = 201
        self.received: list[tuple[str, dict]] = []
        self.devices: dict[str, tuple[ec.EllipticCurvePrivateKey, bytes]] = {}

    def new_device(self, client, name: str) -> str:
        """Subscribes a pretend browser, keeping its keys to decrypt notifications."""
        key = ec.generate_private_key(ec.SECP256R1())
        auth = b"0123456789abcdef"
        endpoint = f"https://push.test/{name}"
        self.devices[endpoint] = (key, auth)
        public = key.public_key().public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)
        body = {"endpoint": endpoint, "keys": {"p256dh": b64(public), "auth": b64(auth)}}
        assert client.post("/api/push/subscriptions", json=body).status_code == 204
        return endpoint

    def send(self, request, **kwargs):
        key, auth = self.devices[request.url]
        assert request.headers["Authorization"].startswith("vapid t=")
        assert request.headers["TTL"] == "86400"
        text = http_ece.decrypt(request.body, private_key=key, auth_secret=auth, version="aes128gcm")
        self.received.append((request.url, json.loads(text)))
        response = requests.Response()
        response.status_code = self.status
        response.url = request.url
        response.request = request
        response._content = b""
        return response

    def close(self):
        pass


@pytest.fixture
def vapid(monkeypatch):
    key = ec.generate_private_key(ec.SECP256R1())
    public = key.public_key().public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)
    monkeypatch.setattr(settings, "vapid_private_key", b64(key.private_numbers().private_value.to_bytes(32, "big")))
    monkeypatch.setattr(settings, "vapid_public_key", b64(public))


@pytest.fixture
def pushes(vapid, monkeypatch):
    service = FakePushService()
    session = requests.Session()
    session.mount("https://push.test/", service)
    monkeypatch.setattr(push, "http", session)
    return service


def test_a_due_reminder_is_sent_to_every_device(client, add_person, pushes):
    phone = pushes.new_device(client, "phone")
    laptop = pushes.new_device(client, "laptop")
    ana = add_person("Ana", 12, 5, 1990, reminder_days_before=1)
    pushes.received.clear()

    reminders.check(date(2026, 5, 11))

    assert pushes.received == [
        (phone, {"title": "Ana's birthday is tomorrow", "body": "Turns 36 on Tuesday 12 May.",
                 "tag": f"birthday-{ana['id']}", "url": "/"}),
        (laptop, {"title": "Ana's birthday is tomorrow", "body": "Turns 36 on Tuesday 12 May.",
                  "tag": f"birthday-{ana['id']}", "url": "/"}),
    ]


@pytest.mark.parametrize(
    ("today", "title", "body"),
    [
        (date(2026, 5, 12), "Ana's birthday is today", "On Tuesday 12 May."),
        (date(2026, 5, 9), "Ana's birthday is in 3 days", "On Tuesday 12 May."),
    ],
)
def test_the_message_says_when(client, add_person, pushes, today, title, body):
    pushes.new_device(client, "phone")
    add_person("Ana", 12, 5, reminder_days_before=3)
    pushes.received.clear()

    reminders.check(today)

    [(_, notification)] = pushes.received
    assert (notification["title"], notification["body"]) == (title, body)


def test_each_reminder_is_sent_once_per_birthday(client, add_person, pushes):
    pushes.new_device(client, "phone")
    add_person("Ana", 12, 5, reminder_days_before=2)
    pushes.received.clear()

    for day in (10, 10, 11, 12):
        reminders.check(date(2026, 5, day))
    assert len(pushes.received) == 1

    reminders.check(date(2027, 5, 10))  # the next year's birthday gets its own reminder
    assert len(pushes.received) == 2


def test_a_missed_reminder_is_sent_late_but_not_after_the_birthday(client, add_person, pushes):
    pushes.new_device(client, "phone")
    add_person("Ana", 12, 5, reminder_days_before=3)
    add_person("Rui", 2, 5, reminder_days_before=3)
    pushes.received.clear()

    reminders.check(date(2026, 5, 12))  # the laptop was off until Ana's birthday

    assert [n["title"] for _, n in pushes.received] == ["Ana's birthday is today"]


def test_nothing_is_sent_when_nothing_is_due(client, add_person, pushes):
    pushes.new_device(client, "phone")
    add_person("Ana", 12, 5, reminder_enabled=False)
    add_person("Rui", 12, 9)
    pushes.received.clear()

    reminders.check(date(2026, 5, 12))

    assert pushes.received == []


def test_without_devices_the_reminder_waits_for_one(client, add_person, pushes):
    add_person("Ana", 12, 5, reminder_days_before=2)
    reminders.check(date(2026, 5, 10))

    pushes.new_device(client, "phone")
    reminders.check(date(2026, 5, 11))

    assert [n["title"] for _, n in pushes.received] == ["Ana's birthday is tomorrow"]


def test_a_failed_push_is_tried_again_at_the_next_check(client, add_person, pushes):
    pushes.new_device(client, "phone")
    add_person("Ana", 12, 5, reminder_days_before=2)
    pushes.received.clear()
    pushes.status = 500

    reminders.check(date(2026, 5, 10))
    pushes.status = 201
    reminders.check(date(2026, 5, 11))

    assert len(pushes.received) == 2  # the failed one, then the retry


@pytest.mark.parametrize("status", [404, 410])
def test_a_device_that_unsubscribed_is_forgotten(client, add_person, pushes, status):
    pushes.new_device(client, "phone")
    add_person("Ana", 12, 5, reminder_days_before=2)
    pushes.received.clear()
    pushes.status = status

    reminders.check(date(2026, 5, 10))
    reminders.check(date(2026, 5, 10))

    assert len(pushes.received) == 1


def test_changing_the_birthday_allows_a_new_reminder(client, add_person, pushes, set_today):
    pushes.new_device(client, "phone")
    ana = add_person("Ana", 12, 5, reminder_days_before=1)
    reminders.check(date(2026, 5, 11))
    pushes.received.clear()

    set_today(2026, 5, 11)
    client.patch(f"/api/people/{ana['id']}", json={"birth_day": 12, "birth_month": 6})
    reminders.check(date(2026, 6, 11))

    assert len(pushes.received) == 1


def test_adding_someone_whose_reminder_is_due_sends_it_straight_away(client, pushes, set_today):
    pushes.new_device(client, "phone")
    set_today(2026, 5, 11)

    client.post("/api/people", json={"name": "Ana", "birth_day": 12, "birth_month": 5})

    assert [n["title"] for _, n in pushes.received] == ["Ana's birthday is tomorrow"]


def test_editing_someone_whose_reminder_becomes_due_sends_it_straight_away(client, add_person, pushes, set_today):
    pushes.new_device(client, "phone")
    set_today(2026, 5, 1)
    ana = add_person("Ana", 12, 5)
    assert pushes.received == []

    client.patch(f"/api/people/{ana['id']}", json={"reminder_days_before": 14})

    assert [n["title"] for _, n in pushes.received] == ["Ana's birthday is in 11 days"]


def test_adding_through_the_assistant_also_checks(client, pushes, set_today, monkeypatch):
    from app import chat

    pushes.new_device(client, "phone")
    set_today(2026, 5, 11)

    def assistant_adds_ana(history, session, today, llm):
        from app.agent import Tools

        Tools(session, today).add_person(name="Ana", birth_day=12, birth_month=5)
        return "Saved Ana."

    monkeypatch.setattr(chat.agent, "reply", assistant_adds_ana)
    client.post("/api/chat", json={"message": "Add Ana, 12 May"})

    assert [n["title"] for _, n in pushes.received] == ["Ana's birthday is tomorrow"]


# Subscriptions


def test_the_browser_gets_the_public_key(client, vapid):
    assert client.get("/api/push/key").json() == {"public_key": settings.vapid_public_key}


def test_without_keys_notifications_say_they_are_not_set_up(client, monkeypatch):
    monkeypatch.setattr(settings, "vapid_private_key", "")  # whatever .env says
    monkeypatch.setattr(settings, "vapid_public_key", "")

    response = client.get("/api/push/key")

    assert response.status_code == 503
    assert response.json()["detail"] == "Notifications are not set up yet."


def test_subscribing_twice_keeps_one_subscription(client, add_person, pushes):
    endpoint = pushes.new_device(client, "phone")
    pushes.new_device(client, "phone")  # the same browser again, with new keys
    add_person("Ana", 12, 5, reminder_days_before=1)
    pushes.received.clear()

    reminders.check(date(2026, 5, 11))

    assert [url for url, _ in pushes.received] == [endpoint]


def test_unsubscribing_stops_notifications(client, add_person, pushes):
    endpoint = pushes.new_device(client, "phone")

    assert client.request("DELETE", "/api/push/subscriptions", json={"endpoint": endpoint}).status_code == 204
    add_person("Ana", 12, 5, reminder_days_before=1)
    reminders.check(date(2026, 5, 11))

    assert pushes.received == []


@pytest.mark.parametrize(
    "body",
    [{"endpoint": "ftp://x", "keys": {"p256dh": "a", "auth": "b"}}, {"endpoint": "https://x", "keys": {"p256dh": "a"}}, {}],
)
def test_invalid_subscriptions_are_rejected(client, vapid, body):
    assert client.post("/api/push/subscriptions", json=body).status_code == 422


# Scheduling


def test_the_check_runs_every_day_at_nine_and_when_the_app_starts(monkeypatch):
    started = []
    monkeypatch.setattr(reminders.BackgroundScheduler, "start", lambda self: started.append(self))

    scheduler = reminders.start_scheduler()

    daily, now = scheduler.get_jobs()
    assert daily.func is reminders.daily and now.func is reminders.daily
    assert str(daily.trigger) == "cron[hour='9', minute='0']"
    assert daily.misfire_grace_time is None  # runs late after sleep rather than being skipped
    assert daily.coalesce
    assert now.trigger.__class__.__name__ == "DateTrigger"
    assert started == [scheduler]


def test_the_time_comes_from_the_app_settings(client, monkeypatch):
    monkeypatch.setattr(reminders.BackgroundScheduler, "start", lambda self: None)
    client.patch("/api/settings", json={"reminder_time": "07:30"})

    daily, _ = reminders.start_scheduler().get_jobs()

    assert str(daily.trigger) == "cron[hour='7', minute='30']"


def test_changing_the_time_moves_the_running_job(client, monkeypatch):
    monkeypatch.setattr(reminders.BackgroundScheduler, "start", lambda self: None)
    scheduler = reminders.start_scheduler()

    client.patch("/api/settings", json={"reminder_time": "18:45"})

    assert str(scheduler.get_job("daily").trigger) == "cron[hour='18', minute='45']"


@pytest.mark.parametrize("value", ["9", "9:00", "25:00", "09:60", "nine", None])
def test_an_invalid_reminder_time_is_refused(client, value):
    response = client.patch("/api/settings", json={"reminder_time": value})

    assert response.status_code == 422 if value is not None else response.status_code == 200
    assert client.get("/api/settings").json()["reminder_time"] == "09:00"


def test_the_app_starts_and_stops_the_scheduler(monkeypatch):
    from fastapi.testclient import TestClient

    events = []

    class FakeScheduler:
        def shutdown(self, wait):
            events.append("stopped")

    monkeypatch.setattr(reminders, "start_scheduler", lambda: events.append("started") or FakeScheduler())
    with TestClient(app):
        assert events == ["started"]
    assert events == ["started", "stopped"]


def test_turning_notifications_on_sends_reminders_that_were_waiting(client, add_person, pushes, set_today):
    set_today(2026, 5, 11)
    add_person("Ana", 12, 5)  # due today, but no device to send it to yet
    assert pushes.received == []

    pushes.new_device(client, "phone")

    assert [n["title"] for _, n in pushes.received] == ["Ana's birthday is tomorrow"]
