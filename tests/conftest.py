import os

# Set before importing the app so tests can never touch the real database.
os.environ["DATABASE_URL"] = "postgresql+psycopg://birthdays:birthdays@localhost:5432/birthdays_test"
os.environ["APP_PASSCODE"] = "test-passcode"

from datetime import date

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import text

from app.birthdays import get_today
from app.db import engine
from app.main import app


@pytest.fixture(scope="session", autouse=True)
def database():
    with engine.begin() as connection:
        connection.execute(text("DROP SCHEMA public CASCADE; CREATE SCHEMA public"))
    command.upgrade(Config("alembic.ini"), "head")


@pytest.fixture(autouse=True)
def empty_tables(database):
    with engine.begin() as connection:
        connection.execute(text("TRUNCATE person RESTART IDENTITY"))


@pytest.fixture
def anonymous_client():
    return TestClient(app)


@pytest.fixture
def client():
    return TestClient(app, headers={"Authorization": "Bearer test-passcode"})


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
