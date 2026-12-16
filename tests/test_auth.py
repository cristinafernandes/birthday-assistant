import pytest
from fastapi.testclient import TestClient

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


def wrong_tries(client, times: int) -> None:
    for _ in range(times):
        assert client.get("/api/people", headers={"Authorization": "Bearer wrong"}).status_code == 401


def from_address(host: str) -> TestClient:
    return TestClient(app, client=(host, 50000))


def test_repeated_wrong_passcodes_are_refused_for_a_while():
    guesser = from_address("10.0.0.1")
    wrong_tries(guesser, 10)

    refused = guesser.get("/api/people", headers={"Authorization": "Bearer test-passcode"})
    assert refused.status_code == 429
    assert int(refused.headers["Retry-After"]) > 0


def test_other_addresses_are_not_refused():
    wrong_tries(from_address("10.0.0.1"), 10)

    owner = from_address("10.0.0.2")
    assert owner.get("/api/people", headers={"Authorization": "Bearer test-passcode"}).status_code == 200


def test_a_few_wrong_passcodes_are_allowed(client):
    wrong_tries(client, 9)
    assert client.get("/api/people").status_code == 200


def test_tries_are_allowed_again_after_the_wait(monkeypatch):
    now = 1000.0
    monkeypatch.setattr("app.auth.monotonic", lambda: now)
    guesser = from_address("10.0.0.1")
    wrong_tries(guesser, 10)

    now += 15 * 60
    assert guesser.get("/api/people", headers={"Authorization": "Bearer test-passcode"}).status_code == 200


def test_health_is_never_refused():
    guesser = from_address("10.0.0.1")
    wrong_tries(guesser, 10)
    assert guesser.get("/api/health").status_code == 200
