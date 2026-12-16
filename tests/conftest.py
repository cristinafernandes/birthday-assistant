import os

# Set before importing the app so tests can never touch the real database.
os.environ["DATABASE_URL"] = "postgresql+psycopg://birthdays:birthdays@localhost:5432/birthdays_test"
os.environ["APP_PASSCODE"] = "test-passcode"
os.environ["OPENROUTER_API_KEY"] = "test-key"
os.environ["OPENROUTER_BASE_URL"] = "https://llm.test/v1"  # never the real service; see tests/test_chat.py
os.environ["WHISPER_MODEL"] = "base"  # smaller and quicker to download than the default

from datetime import date

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import text

from app.auth import wrong_tries
from app.birthdays import get_today
from app.db import engine
from app.main import app


@pytest.fixture(scope="session", autouse=True)
def database():
    with engine.begin() as connection:
        connection.execute(text("DROP SCHEMA public CASCADE; CREATE SCHEMA public"))
    command.upgrade(Config("alembic.ini"), "head")
    with engine.connect() as connection:
        labels = connection.execute(text("SELECT name, color FROM label ORDER BY id")).mappings().all()
        colors = connection.execute(text("SELECT hex FROM color ORDER BY id")).mappings().all()
    return labels, colors


@pytest.fixture(autouse=True)
def only_defaults(database):
    labels, colors = database
    with engine.begin() as connection:
        connection.execute(
            text("TRUNCATE person, label, color, push_subscription, chat_message, setting RESTART IDENTITY")
        )
        connection.execute(text("INSERT INTO label (name, color) VALUES (:name, :color)"), labels)
        connection.execute(text("INSERT INTO color (hex) VALUES (:hex)"), colors)


@pytest.fixture(autouse=True)
def no_wrong_passcodes_yet():
    wrong_tries.clear()


@pytest.fixture
def anonymous_client():
    return TestClient(app)


@pytest.fixture
def client():
    return TestClient(app, headers={"Authorization": "Bearer test-passcode"})


@pytest.fixture
def label_id(client):
    def find(name: str) -> int:
        return next(label["id"] for label in client.get("/api/labels").json() if label["name"] == name)

    return find


@pytest.fixture
def set_today():
    def set_to(year: int, month: int, day: int):
        app.dependency_overrides[get_today] = lambda: date(year, month, day)

    yield set_to
    app.dependency_overrides.clear()


@pytest.fixture
def add_person(client):
    def add(name: str, day: int, month: int, year: int | None = None, **extra) -> dict:
        body = {"name": name, "birth_day": day, "birth_month": month, "birth_year": year, **extra}
        response = client.post("/api/people", json=body)
        assert response.status_code == 201, response.text
        return response.json()

    return add
