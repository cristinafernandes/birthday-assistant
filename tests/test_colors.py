import pytest

DEFAULTS = [
    "#e8635a", "#f9a64a", "#f8e06a", "#86d672", "#2fa898",
    "#8fd8f7", "#5b84f0", "#c9a5fa", "#ff86c8", "#b9c1be",
]


def colors(client):
    return [color["hex"] for color in client.get("/api/colors").json()]


def test_ten_colours_to_start_with(client):
    assert colors(client) == DEFAULTS


def test_add_as_many_colours_as_wanted(client):
    for hex_code in ["#1A237E", "#7b1fa2", "#004d40"]:
        assert client.post("/api/colors", json={"hex": hex_code}).status_code == 201

    assert colors(client) == [*DEFAULTS, "#1a237e", "#7b1fa2", "#004d40"]


@pytest.mark.parametrize("hex_code", ["#e8635a", "#E8635A"])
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
    assert "#f9a64a" not in colors(client)
    assert client.delete(f"/api/colors/{orange['id']}").status_code == 404


def test_a_label_keeps_a_colour_that_is_removed(client, label_id):
    red = client.get("/api/colors").json()[0]

    client.delete(f"/api/colors/{red['id']}")

    family = next(label for label in client.get("/api/labels").json() if label["name"] == "Family")
    assert family["color"] == "#e8635a"
