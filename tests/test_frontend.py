import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.frontend import add_frontend


@pytest.fixture
def site(tmp_path):
    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text("<p>the app</p>")
    (dist / "sw.js").write_text("// worker")
    (dist / "assets" / "index-abc.js").write_text("// code")
    (tmp_path / "secret.txt").write_text("not for the web")

    app = FastAPI()

    @app.get("/api/health")
    def health():
        return {"status": "ok"}

    add_frontend(app, dist)
    return TestClient(app)


def test_files_are_served_as_they_are(site):
    assert site.get("/sw.js").text == "// worker"
    assert site.get("/assets/index-abc.js").text == "// code"


@pytest.mark.parametrize("path", ["/", "/calendar", "/people/12", "/listen"])
def test_every_screen_gets_the_app(site, path):
    response = site.get(path)

    assert response.status_code == 200
    assert response.text == "<p>the app</p>"
    assert response.headers["cache-control"] == "no-cache"


def test_the_api_comes_first(site):
    assert site.get("/api/health").json() == {"status": "ok"}


@pytest.mark.parametrize("path", ["/api", "/api/nothing-here"])
def test_unknown_api_addresses_are_not_found(site, path):
    assert site.get(path).status_code == 404


@pytest.mark.parametrize("path", ["/../secret.txt", "/%2e%2e/secret.txt", "/assets/../../secret.txt"])
def test_files_outside_the_app_are_never_served(site, path):
    assert "not for the web" not in site.get(path).text


def test_without_a_build_nothing_is_added(tmp_path):
    app = FastAPI()

    add_frontend(app, tmp_path / "missing")

    assert TestClient(app).get("/").status_code == 404
