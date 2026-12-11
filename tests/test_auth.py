import pytest

from app.main import app

PRIVATE_ROUTES = [
    (method.upper(), path.replace("{person_id}", "1"))
    for path, operations in app.openapi()["paths"].items()
    for method in operations
    if path != "/api/health"
]


@pytest.mark.parametrize(("method", "path"), PRIVATE_ROUTES)
@pytest.mark.parametrize("headers", [{}, {"Authorization": "Bearer wrong"}, {"Authorization": "Bearer "}])
def test_private_routes_reject_a_missing_or_wrong_passcode(anonymous_client, method, path, headers):
    assert anonymous_client.request(method, path, headers=headers).status_code == 401


def test_the_private_route_list_is_not_empty():
    assert ("POST", "/api/people") in PRIVATE_ROUTES


def test_health_is_public(anonymous_client):
    assert anonymous_client.get("/api/health").status_code == 200


def test_the_right_passcode_is_accepted(client):
    assert client.get("/api/people").status_code == 200
