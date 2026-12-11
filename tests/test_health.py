from sqlalchemy import text

from app.db import engine


def test_health_reports_ok(client):
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}


def test_suite_runs_against_the_test_database():
    with engine.connect() as connection:
        assert connection.scalar(text("SELECT current_database()")) == "birthdays_test"
