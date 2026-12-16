import pytest

DEFAULTS = [
    "#de8468", "#b98aa9", "#ecc86e", "#93be86", "#5eab9d",
    "#a9d3e6", "#7896d2", "#d2b8ea", "#f0b3c2", "#d9cbbd",
]


def colors(client):
    return [color["hex"] for color in client.get("/api/colors").json()]


def test_ten_colours_to_start_with(client):
    assert colors(client) == DEFAULTS


def test_add_as_many_colours_as_wanted(client):
    for hex_code in ["#1A237E", "#7b1fa2", "#004d40"]:
        assert client.post("/api/colors", json={"hex": hex_code}).status_code == 201

    assert colors(client) == [*DEFAULTS, "#1a237e", "#7b1fa2", "#004d40"]


@pytest.mark.parametrize("hex_code", ["#de8468", "#DE8468"])
def test_a_colour_cannot_be_added_twice(client, hex_code):
    response = client.post("/api/colors", json={"hex": hex_code})

    assert response.status_code == 409
    assert response.json()["detail"] == "That colour is already in your colours."
    assert colors(client) == DEFAULTS


@pytest.mark.parametrize("hex_code", ["red", "#ff00", "ff0000", "", None])
def test_invalid_colours_are_rejected(client, hex_code):
    assert client.post("/api/colors", json={"hex": hex_code}).status_code == 422


def test_remove_a_colour(client):
    orange = client.get("/api/colors").json()[1]

    assert client.delete(f"/api/colors/{orange['id']}").status_code == 204
    assert "#b98aa9" not in colors(client)
    assert client.delete(f"/api/colors/{orange['id']}").status_code == 404


def test_a_label_keeps_a_colour_that_is_removed(client, label_id):
    red = client.get("/api/colors").json()[0]

    client.delete(f"/api/colors/{red['id']}")

    family = next(label for label in client.get("/api/labels").json() if label["name"] == "Family")
    assert family["color"] == "#de8468"


def test_old_suggested_colours_become_the_softer_ones_and_added_colours_stay(client):
    from alembic import command
    from alembic.config import Config
    from sqlalchemy import text

    from app.db import engine

    config = Config("alembic.ini")
    engine.dispose()
    command.downgrade(config, "d8e2b6c4a913")
    try:
        with engine.begin() as connection:
            assert connection.scalar(text("SELECT color FROM label WHERE name = 'Family'")) == "#e8635a"
            connection.execute(text("INSERT INTO color (hex) VALUES ('#123456')"))
    finally:
        command.upgrade(config, "head")

    family = next(label for label in client.get("/api/labels").json() if label["name"] == "Family")
    assert family["color"] == "#de8468"
    assert colors(client) == [*DEFAULTS, "#123456"]
