import pytest
from alembic import command
from alembic.config import Config
from sqlalchemy import text

from app.db import engine


def labels(client):
    return [(label["name"], label["color"]) for label in client.get("/api/labels").json()]


def test_default_labels_with_other_last(client):
    assert labels(client) == [
        ("Family", "#e8635a"),
        ("Close friends", "#f8e06a"),
        ("Friends", "#86d672"),
        ("Work colleagues", "#5b84f0"),
        ("School and university", "#c9a5fa"),
        ("Neighbours", "#2fa898"),
        ("Other", "#b9c1be"),
    ]


def test_create_a_label(client):
    response = client.post("/api/labels", json={"name": " Book club ", "color": "#f9a64a"})

    assert response.status_code == 201
    assert response.json()["name"] == "Book club"
    assert labels(client)[-2:] == [("Book club", "#f9a64a"), ("Other", "#b9c1be")]


@pytest.mark.parametrize("name", ["Family", "family", " FAMILY "])
def test_duplicate_names_are_rejected(client, name):
    response = client.post("/api/labels", json={"name": name, "color": "#f9a64a"})

    assert response.status_code == 409
    assert response.json()["detail"] == "You already have a label with that name."
    assert len(labels(client)) == 7


@pytest.mark.parametrize("change", [{"name": " "}, {"name": "x" * 31}, {"color": "red"}, {"color": "#ff00"}, {"color": "ff0000"}, {"color": None}])
def test_invalid_labels_are_rejected(client, change):
    body = {"name": "Book club", "color": "#f9a64a", **change}

    assert client.post("/api/labels", json=body).status_code == 422


def test_change_a_colour(client, label_id):
    response = client.patch(f"/api/labels/{label_id('Family')}", json={"color": "#ff86c8"})

    assert response.status_code == 200
    assert ("Family", "#ff86c8") in labels(client)


def test_an_invalid_colour_is_rejected(client, label_id):
    assert client.patch(f"/api/labels/{label_id('Family')}", json={"color": "beige"}).status_code == 422
    assert ("Family", "#e8635a") in labels(client)


def test_renaming_a_label_keeps_its_colour_and_people(client, add_person, label_id):
    ana = add_person("Ana", 12, 5, label_id=label_id("Family"))

    response = client.patch(f"/api/labels/{label_id('Family')}", json={"name": " Relatives "})

    assert response.status_code == 200
    assert ("Relatives", "#e8635a") in labels(client)
    assert "Family" not in dict(labels(client))
    assert client.get(f"/api/people/{ana['id']}").json()["label"]["name"] == "Relatives"


@pytest.mark.parametrize("name", ["Friends", "friends", " FRIENDS "])
def test_a_label_cannot_take_the_name_of_another(client, label_id, name):
    assert client.patch(f"/api/labels/{label_id('Family')}", json={"name": name}).status_code == 409
    assert ("Family", "#e8635a") in labels(client)


def test_a_label_can_change_only_its_capital_letters(client, label_id):
    assert client.patch(f"/api/labels/{label_id('Family')}", json={"name": "FAMILY"}).status_code == 200
    assert "FAMILY" in dict(labels(client))


@pytest.mark.parametrize("name", ["", "  ", "x" * 31])
def test_invalid_new_names_are_rejected(client, label_id, name):
    assert client.patch(f"/api/labels/{label_id('Family')}", json={"name": name}).status_code == 422


def test_other_cannot_be_renamed_but_can_be_recoloured(client, label_id):
    url = f"/api/labels/{label_id('Other')}"

    assert client.patch(url, json={"name": "Misc"}).status_code == 409
    assert client.patch(url, json={"color": "#ff86c8"}).status_code == 200
    assert labels(client)[-1] == ("Other", "#ff86c8")


def test_removing_a_label_moves_its_people_to_other(client, add_person, label_id):
    ana = add_person("Ana", 12, 5, label_id=label_id("Family"))
    rui = add_person("Rui", 12, 5, label_id=label_id("Friends"))

    assert client.delete(f"/api/labels/{label_id('Family')}").status_code == 204

    assert "Family" not in dict(labels(client))
    assert client.get(f"/api/people/{ana['id']}").json()["label"]["name"] == "Other"
    assert client.get(f"/api/people/{rui['id']}").json()["label"]["name"] == "Friends"


def test_other_cannot_be_removed(client, label_id):
    assert client.delete(f"/api/labels/{label_id('Other')}").status_code == 409
    assert "Other" in dict(labels(client))


@pytest.mark.parametrize("method", ["PATCH", "DELETE"])
def test_unknown_label_is_not_found(client, method):
    body = {"color": "#ff86c8"} if method == "PATCH" else None

    assert client.request(method, "/api/labels/999", json=body).status_code == 404


def test_labels_count_their_people(client, add_person, label_id):
    add_person("Ana", 12, 5, label_id=label_id("Family"))
    add_person("Rui", 12, 5, label_id=label_id("Family"))
    add_person("Eva", 12, 5)

    counts = {label["name"]: label["people"] for label in client.get("/api/labels").json()}

    assert (counts["Family"], counts["Other"], counts["Friends"]) == (2, 1, 0)


def test_a_person_can_have_a_label_and_change_it(client, add_person, label_id):
    person = add_person("Ana", 12, 5, label_id=label_id("Family"))
    assert person["label"] == {"id": label_id("Family"), "name": "Family", "color": "#e8635a"}

    response = client.patch(f"/api/people/{person['id']}", json={"label_id": label_id("Friends")})
    assert response.json()["label"]["name"] == "Friends"


def test_updating_something_else_keeps_the_label(client, add_person, label_id):
    person = add_person("Ana", 12, 5, label_id=label_id("Family"))

    assert client.patch(f"/api/people/{person['id']}", json={"name": "Eva"}).json()["label"]["name"] == "Family"


def test_unknown_labels_are_rejected_for_people(client, add_person):
    person = add_person("Ana", 12, 5)
    body = {"name": "Rui", "birth_day": 12, "birth_month": 5, "label_id": 999}

    assert client.post("/api/people", json=body).status_code == 422
    assert client.patch(f"/api/people/{person['id']}", json={"label_id": 999}).status_code == 422
    assert client.get("/api/people").json() == [person]


def test_people_saved_before_labels_existed_become_other(client):
    config = Config("alembic.ini")
    engine.dispose()
    command.downgrade(config, "f308607ea514")
    try:
        with engine.begin() as connection:
            connection.execute(
                text(
                    "INSERT INTO person (name, birth_day, birth_month, reminder_enabled, reminder_days_before)"
                    " VALUES ('Ana', 12, 5, true, 1)"
                )
            )
    finally:
        command.upgrade(config, "head")

    [person] = client.get("/api/people").json()
    assert (person["name"], person["label"]["name"]) == ("Ana", "Other")


def test_any_colour_can_be_used_and_is_stored_in_lower_case(client, label_id):
    assert client.post("/api/labels", json={"name": "Book club", "color": "#AB12CD"}).status_code == 201
    assert ("Book club", "#ab12cd") in labels(client)


@pytest.mark.parametrize("color", ["#e8635a", "#E8635A"])  # Family's red
def test_two_labels_cannot_share_a_colour(client, label_id, color):
    created = client.post("/api/labels", json={"name": "Book club", "color": color})
    recoloured = client.patch(f"/api/labels/{label_id('Friends')}", json={"color": color})

    assert (created.status_code, recoloured.status_code) == (409, 409)
    assert created.json()["detail"] == "Family already uses that colour."
    assert ("Friends", "#86d672") in labels(client)


def test_a_label_can_keep_its_own_colour(client, label_id):
    assert client.patch(f"/api/labels/{label_id('Family')}", json={"color": "#e8635a"}).status_code == 200


def test_a_removed_labels_colour_becomes_free(client, label_id):
    client.delete(f"/api/labels/{label_id('Family')}")

    assert client.post("/api/labels", json={"name": "Relatives", "color": "#e8635a"}).status_code == 201


def test_palette_names_become_colours(client, label_id):
    config = Config("alembic.ini")
    engine.dispose()
    command.downgrade(config, "a1c4e7d20b55")
    try:
        with engine.begin() as connection:
            assert connection.scalar(text("SELECT color FROM label WHERE name = 'Family'")) == "red"
    finally:
        command.upgrade(config, "head")

    assert ("Family", "#e8635a") in labels(client)
