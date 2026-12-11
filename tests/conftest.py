import os

# Set before importing the app so tests can never touch the real database.
os.environ["DATABASE_URL"] = "postgresql+psycopg://birthdays:birthdays@localhost:5432/birthdays_test"

import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import text

from app.db import engine
from app.main import app


@pytest.fixture(scope="session", autouse=True)
def database():
    with engine.begin() as connection:
        connection.execute(text("DROP SCHEMA public CASCADE; CREATE SCHEMA public"))
    command.upgrade(Config("alembic.ini"), "head")


@pytest.fixture
def client():
    return TestClient(app)
