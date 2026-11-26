import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.cors import configure_cors


def client(monkeypatch, mode, origins=""):
    monkeypatch.setenv("APP_ENV", mode)
    monkeypatch.setenv("TAYO_CORS_ORIGINS", origins)
    app = FastAPI()
    configure_cors(app)
    return TestClient(app)


def preflight(client, origin):
    return client.options("/", headers={
        "Origin": origin,
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "authorization,content-type",
    })


def test_production_requires_exact_origins(monkeypatch):
    app = client(monkeypatch, "production", "https://tayo.example, https://team.example/")
    for origin in ["https://tayo.example", "https://team.example"]:
        response = preflight(app, origin)
        assert response.status_code == 200
        assert response.headers["access-control-allow-origin"] == origin
    assert preflight(app, "https://unlisted.example").status_code == 400
    assert preflight(app, "http://localhost:3211").status_code == 400


def test_local_ports_and_empty_staging_configuration(monkeypatch):
    app = client(monkeypatch, "development")
    for origin in ["http://127.0.0.1:3211", "http://localhost:3000", "http://[::1]:4001"]:
        assert preflight(app, origin).status_code == 200
    assert preflight(app, "http://localhost.example:3000").status_code == 400
    assert preflight(client(monkeypatch, "staging"), "https://tayo.example").status_code == 400


@pytest.mark.parametrize("invalid", ["*", "null", "https://*.example", "https://example.com/path", "http://tayo.example"])
def test_invalid_policy_cannot_enable_credentialed_origins(monkeypatch, invalid):
    with pytest.raises(ValueError):
        client(monkeypatch, "production", invalid)
