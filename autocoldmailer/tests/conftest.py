"""
Pytest configuration for TAYO Test Suite
Ensures tests run in isolated zero-cost mock mode without spending AWS Bedrock credits.
"""

import os

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import engine, get_db
from app.main import app
from app.models import Base

# Ensure Mock AI provider is active across test suite
os.environ["USE_MOCK_AI"] = "true"
os.environ["AI_PROVIDER"] = "mock"

# Ensure database tables exist for default test engine
Base.metadata.create_all(bind=engine)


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
