"""
Test FastAPI API Endpoints (v1 and Legacy Backwards Compatibility)
"""

import pytest
from fastapi.testclient import TestClient

from app.main import app
from tests.conftest import auth_headers, create_test_user


@pytest.fixture
def client():
    return TestClient(app)


def test_legacy_health_check(client):
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert data["database"] == "connected"


def test_v1_health_check(client):
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] in ["healthy", "degraded"]
    assert "services" in data
    assert "database" in data["services"]
    assert "ai_gateway" in data["services"]
    assert "cost_controls" in data["services"]


def test_public_health_routes_report_states_only(client):
    """The public health routes say how the service is, never what it spends or why a database call failed."""
    body = client.get("/api/v1/health").json()
    assert "error" not in body["services"]["database"]
    assert set(body["services"]["cost_controls"]) == {"status"}
    assert "daily_spend_usd" not in client.get("/api/v1/health").text


def test_v1_agents_status(db_session, api_client):
    # Needs a session token
    assert api_client.get("/api/v1/agents/status").status_code == 401

    member = create_test_user(db_session)
    response = api_client.get("/api/v1/agents/status", headers=auth_headers(member))
    assert response.status_code == 200
    data = response.json()
    assert data["orchestrator_status"] == "OPERATIONAL"
    assert len(data["registered_agents"]) >= 8

    agent_names = [a["name"] for a in data["registered_agents"]]
    assert "TAYOOrchestrator" in agent_names
    assert "ProfileManagerAgent" in agent_names
    assert "DiscoveryManagerAgent" in agent_names
    assert "VerificationAgent" in agent_names
    assert "MatchingEngineAgent" in agent_names
    assert "OutreachDraftAgent" in agent_names


def test_v1_usage_status(db_session, api_client):
    # The spend of the whole service: no token 401, ordinary account 403, operator 200
    assert api_client.get("/api/v1/usage/status").status_code == 401
    member = create_test_user(db_session)
    assert api_client.get("/api/v1/usage/status", headers=auth_headers(member)).status_code == 403

    operator = create_test_user(db_session, role="ADMIN")
    response = api_client.get("/api/v1/usage/status", headers=auth_headers(operator))
    assert response.status_code == 200
    data = response.json()
    assert "daily_spend_usd" in data
    assert "max_daily_cost_usd" in data
    assert "kill_switch_active" in data
    assert "total_tokens_consumed_today" in data


def test_legacy_dashboard_stats(db_session, api_client):
    # Counts across every user: no token 401, ordinary account 403, operator 200
    assert api_client.get("/api/dashboard/stats").status_code == 401
    member = create_test_user(db_session)
    assert api_client.get("/api/dashboard/stats", headers=auth_headers(member)).status_code == 403

    operator = create_test_user(db_session, role="ADMIN")
    response = api_client.get("/api/dashboard/stats", headers=auth_headers(operator))
    assert response.status_code == 200
    data = response.json()
    assert "contacts_count" in data
    assert "opportunities_count" in data
    assert "queue_count" in data


def test_request_id_and_latency_headers(client):
    response = client.get("/api/v1/health")
    assert "x-request-id" in response.headers
    assert "x-process-time-ms" in response.headers
