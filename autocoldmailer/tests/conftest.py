"""
Pytest configuration for TAYO Test Suite
Ensures tests run in isolated zero-cost mock mode without spending AWS Bedrock credits.
"""

import os
import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import engine, get_db
from app.main import app
from app.models import Base, Membership, Organization, User
from app.rate_limit import paid_call_limiter
from app.security import create_access_token

# Ensure Mock AI provider is active across test suite
os.environ["USE_MOCK_AI"] = "true"
os.environ["AI_PROVIDER"] = "mock"

# Ensure database tables exist for default test engine
Base.metadata.create_all(bind=engine)


# ==============================================================================
# SIGNED-IN TEST USERS
# Every route except the health probes and the sign-in routes needs a session
# token, so tests create a throwaway account and send its token.
# ==============================================================================

def create_test_user(db, *, role: str = "MEMBER", full_name: str = "Test Scholar", with_workspace: bool = True) -> User:
    """Create a throwaway account (made-up address) and, like signup does, its own workspace."""
    user = User(
        email=f"user_{uuid.uuid4().hex[:12]}@example.test",
        full_name=full_name,
        role=role,
        is_active=True,
    )
    db.add(user)
    db.flush()
    if with_workspace:
        organization = Organization(name=f"{full_name}'s Workspace", slug=f"org-{uuid.uuid4().hex[:16]}")
        db.add(organization)
        db.flush()
        db.add(Membership(user_id=user.id, organization_id=organization.id, role="OWNER"))
    db.commit()
    db.refresh(user)
    return user


def auth_headers(user: User) -> dict[str, str]:
    """Authorization header carrying a valid session token for the given account."""
    token = create_access_token({"sub": user.id, "email": user.email})
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture(autouse=True)
def _fresh_paid_call_counts():
    """The paid-call limiter counts in process memory too: start every test from zero."""
    paid_call_limiter.reset()
    yield
    paid_call_limiter.reset()


@pytest.fixture(scope="function")
def db_session():
    """In-memory SQLite database session for fast, isolated tests."""
    test_engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=test_engine)
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
    session = TestingSessionLocal()

    # Override get_db dependency in FastAPI app
    def override_get_db():
        try:
            yield session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db

    try:
        yield session
    finally:
        session.close()
        app.dependency_overrides.pop(get_db, None)


@pytest.fixture(scope="function")
def api_client(db_session):
    """HTTP client that talks to the same in-memory database as `db_session`."""
    return TestClient(app)
