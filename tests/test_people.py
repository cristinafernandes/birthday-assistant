from datetime import date, timedelta

import pytest

ANA = {"name": "Ana", "birth_day": 12, "birth_month": 5, "birth_year": 1990}


def test_create_and_read_a_person(client, label_id):
    created = client.post("/api/people", json={**ANA, "notes": "Loves pottery"})

    assert created.status_code == 201
    person = created.json()
    assert person == {
        **ANA,
        "id": person["id"],
        "notes": "Loves pottery",
        "label_id": label_id("Other"),
        "label": {"id": label_id("Other"), "name": "Other", "color": "#b9c1be"},
        "reminder_enabled": True,
        "reminder_days_before": 1,
    }
    assert client.get(f"/api/people/{person['id']}").json() == person


def test_year_is_optional(add_person):
    assert add_person("Ana", 12, 5)["birth_year"] is None


def test_name_is_trimmed(add_person):
    assert add_person("  Ana ", 12, 5)["name"] == "Ana"


def test_people_are_listed_by_name_ignoring_case(client, add_person):
    for name in ["carla", "Bruno", "ana"]:
        add_person(name, 1, 1)

    assert [p["name"] for p in client.get("/api/people").json()] == ["ana", "Bruno", "carla"]


def test_update_changes_only_the_given_fields(client, add_person):
    person = add_person("Ana", 12, 5, 1990, notes="Loves pottery")

    response = client.patch(f"/api/people/{person['id']}", json={"birth_day": 13})

    assert response.status_code == 200
    assert response.json() == {**person, "birth_day": 13}
    assert client.get(f"/api/people/{person['id']}").json() == {**person, "birth_day": 13}


def test_update_can_clear_the_year(client, add_person):
    person = add_person("Ana", 12, 5, 1990)

    response = client.patch(f"/api/people/{person['id']}", json={"birth_year": None})

    assert response.json()["birth_year"] is None


def test_update_cannot_change_the_id(client, add_person):
    person = add_person("Ana", 12, 5)

    assert client.patch(f"/api/people/{person['id']}", json={"id": 999}).json() == person


@pytest.mark.parametrize("changes", [{"birth_month": 2, "birth_day": 30}, {"birth_month": 2}, {"name": None}])
def test_invalid_update_is_rejected_and_changes_nothing(client, add_person, changes):
    person = add_person("Ana", 31, 5)

    assert client.patch(f"/api/people/{person['id']}", json=changes).status_code == 422
    assert client.get(f"/api/people/{person['id']}").json() == person


def test_delete(client, add_person):
    person = add_person("Ana", 12, 5)

    assert client.delete(f"/api/people/{person['id']}").status_code == 204
    assert client.get(f"/api/people/{person['id']}").status_code == 404


@pytest.mark.parametrize("method", ["GET", "PATCH", "DELETE"])
def test_unknown_person_is_not_found(client, method):
    body = {"name": "Ana"} if method == "PATCH" else None

    assert client.request(method, "/api/people/999", json=body).status_code == 404


@pytest.mark.parametrize(
    "invalid",
    [
        {"birth_day": 30, "birth_month": 2},
        {"birth_day": 31, "birth_month": 4},
        {"birth_day": 29, "birth_month": 2, "birth_year": 2023},
        {"birth_day": 0},
        {"birth_day": 32},
        {"birth_month": 0},
        {"birth_month": 13},
        {"birth_year": 0},
        {"birth_year": 99999},
        {"name": ""},
        {"name": "   "},
        {"name": None},
        {"reminder_days_before": -1},
    ],
)
def test_invalid_person_is_rejected(client, invalid):
    assert client.post("/api/people", json={**ANA, **invalid}).status_code == 422
    assert client.get("/api/people").json() == []


def test_birth_date_in_the_future_is_rejected(client):
    tomorrow = date.today() + timedelta(days=1)
    body = {
        "name": "Ana",
        "birth_day": tomorrow.day,
        "birth_month": tomorrow.month,
        "birth_year": tomorrow.year,
    }

    assert client.post("/api/people", json=body).status_code == 422


@pytest.mark.parametrize("year", [None, 2000])
def test_feb_29_is_accepted_without_a_year_or_in_a_leap_year(add_person, year):
    assert add_person("Ana", 29, 2, year)["birth_day"] == 29
