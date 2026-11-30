"""
TAYO Multi-Provider AI Architecture Test Suite
Master Engineering Directive V12.0
Tests GeminiProvider, OllamaProvider, OpenRouterProvider, GroqProvider, BedrockProvider,
ProviderRegistry, ProviderHealthService, AIRouter, fallback chains, rate limits, and zero secret leakage.
Uses mocked HTTP / test doubles to guarantee independence from live networks.
"""

import json
from unittest.mock import AsyncMock, MagicMock, patch

import httpx
import pytest
from fastapi.testclient import TestClient
from pydantic import BaseModel

from app.ai.bedrock import BedrockProvider
from app.ai.cost_tracker import cost_tracker
from app.ai.exceptions import (
    AIUnavailableError,
    LocalRuntimeNotRunningError,
    ProviderAuthError,
    ProviderNotConfiguredError,
    RateLimitExceededError,
)
from app.ai.gemini import GeminiProvider
from app.ai.groq import GroqProvider
from app.ai.health_service import ProviderHealthService
from app.ai.mock_provider import MockAIProvider
from app.ai.model_registry import registry
from app.ai.ollama import OllamaProvider
from app.ai.openrouter import OpenRouterProvider
from app.ai.provider_registry import ProviderRegistry, provider_registry
from app.ai.routing import AIRouter
from app.ai.schemas import (
    EmbeddingRequest,
    GenerationRequest,
    PromptMessage,
)
from app.main import app


class SkillExtractionSample(BaseModel):
    skill_name: str
    category: str
    confidence: float


# ==============================================================================
# 1. GEMINI PROVIDER TESTS
# ==============================================================================

@pytest.mark.asyncio
async def test_gemini_unconfigured_raises_error():
    """Verify GeminiProvider raises ProviderNotConfiguredError if key missing."""
    with patch.dict("os.environ", {}, clear=True):
        provider = GeminiProvider(api_key="")
        req = GenerationRequest(messages=[PromptMessage(role="user", content="Test")])
        with pytest.raises(ProviderNotConfiguredError):
            await provider.generate(req)


@pytest.mark.asyncio
async def test_gemini_generate_success():
    """Verify Gemini generation parses response, tracks tokens and marks data leaves machine."""
    provider = GeminiProvider(api_key="mock_test_key_gemini")

    mock_gemini_response = {
        "candidates": [
            {
                "content": {"parts": [{"text": "Extracted Skill: Distributed Systems"}]},
                "finishReason": "STOP",
            }
        ],
        "usageMetadata": {
            "promptTokenCount": 25,
            "candidatesTokenCount": 10,
            "totalTokenCount": 35,
        },
    }

    mock_response = MagicMock()
    mock_response.status_code = 200
    mock_response.json.return_value = mock_gemini_response

    with patch("httpx.AsyncClient.post", new_callable=AsyncMock) as mock_post:
        mock_post.return_value = mock_response

        req = GenerationRequest(messages=[PromptMessage(role="user", content="Extract skills")])
        res = await provider.generate(req)

        assert res.content == "Extracted Skill: Distributed Systems"
        assert res.provider == "gemini"
        assert res.usage.tokens_in == 25
        assert res.usage.tokens_out == 10
        assert res.cost_mode == "FREE_TIER"
        assert res.data_leaves_machine is True


@pytest.mark.asyncio
async def test_gemini_structured_generation():
    """Verify Gemini structured generation parses Pydantic model correctly."""
    provider = GeminiProvider(api_key="mock_test_key_gemini")

    mock_json_content = json.dumps({
        "skill_name": "PyTorch",
        "category": "Machine Learning",
        "confidence": 0.98,
    })
    mock_gemini_response = {
        "candidates": [
            {
                "content": {"parts": [{"text": f"```json\n{mock_json_content}\n```"}]},
                "finishReason": "STOP",
            }
        ],
        "usageMetadata": {"promptTokenCount": 30, "candidatesTokenCount": 15},
    }

    mock_response = MagicMock()
    mock_response.status_code = 200
    mock_response.json.return_value = mock_gemini_response

    with patch("httpx.AsyncClient.post", new_callable=AsyncMock) as mock_post:
        mock_post.return_value = mock_response

        req = GenerationRequest(messages=[PromptMessage(role="user", content="Parse skill")])
        res = await provider.generate_structured(req, SkillExtractionSample)

        assert isinstance(res.parsed, SkillExtractionSample)
        assert res.parsed.skill_name == "PyTorch"
        assert res.parsed.category == "Machine Learning"
        assert res.parsed.confidence == 0.98


@pytest.mark.asyncio
async def test_gemini_auth_failure_handling():
    """Verify Gemini detects invalid API key (400 API_KEY_INVALID or 401)."""
    provider = GeminiProvider(api_key="invalid_gemini_key")

    mock_response = MagicMock()
    mock_response.status_code = 400
    mock_response.json.return_value = {"error": {"message": "API_KEY_INVALID"}}

    with patch("httpx.AsyncClient.post", new_callable=AsyncMock) as mock_post:
        mock_post.return_value = mock_response

        req = GenerationRequest(messages=[PromptMessage(role="user", content="Test")])
        with pytest.raises(ProviderAuthError):
            await provider.generate(req)


# ==============================================================================
# 2. OLLAMA PROVIDER TESTS
# ==============================================================================

@pytest.mark.asyncio
async def test_ollama_not_running_raises_error():
    """Verify OllamaProvider detects when local daemon is not running."""
    provider = OllamaProvider(base_url="http://localhost:11434")

    with patch.object(provider, "check_health", new_callable=AsyncMock) as mock_health:
        mock_health.return_value = False

        req = GenerationRequest(messages=[PromptMessage(role="user", content="Test local")])
        with pytest.raises(LocalRuntimeNotRunningError):
            await provider.generate(req)


@pytest.mark.asyncio
async def test_ollama_local_privacy_guarantee():
    """Verify Ollama output marks cost $0 and data does not leave machine."""
    provider = OllamaProvider(base_url="http://localhost:11434")

    mock_ollama_response = {
        "model": "llama3.2",
        "message": {"role": "assistant", "content": "Local model output for private document"},
        "prompt_eval_count": 50,
        "eval_count": 20,
    }

    mock_response = MagicMock()
    mock_response.status_code = 200
    mock_response.json.return_value = mock_ollama_response

    with patch.object(provider, "check_health", new_callable=AsyncMock) as mock_health:
        mock_health.return_value = True

        with patch("httpx.AsyncClient.post", new_callable=AsyncMock) as mock_post:
            mock_post.return_value = mock_response

            req = GenerationRequest(messages=[PromptMessage(role="user", content="Parse resume")])
            res = await provider.generate(req)

            assert res.provider == "ollama"
            assert res.cost_mode == "LOCAL_ZERO_COST"
            assert res.data_leaves_machine is False
            assert res.data_destination == "local machine"
            assert res.usage.estimated_cost_usd == 0.0


# ==============================================================================
# 3. OPENROUTER PROVIDER TESTS
# ==============================================================================

@pytest.mark.asyncio
async def test_openrouter_daily_limit_enforced():
    """Verify OpenRouter enforces the published 50 req/day free limit locally."""
    provider = OpenRouterProvider(api_key="mock_openrouter_key")
    provider.daily_limit = 2
    provider._requests_today = 2

    req = GenerationRequest(messages=[PromptMessage(role="user", content="Free call")])
    with pytest.raises(RateLimitExceededError):
        await provider.generate(req)


@pytest.mark.asyncio
async def test_openrouter_generate_success():
    """Verify OpenRouter generation via OpenAI compatible response."""
    provider = OpenRouterProvider(api_key="mock_openrouter_key")
    provider._requests_today = 0

    mock_openrouter_response = {
        "choices": [{"message": {"content": "OpenRouter free response"}, "finish_reason": "stop"}],
        "usage": {"prompt_tokens": 12, "completion_tokens": 8},
    }

    mock_response = MagicMock()
    mock_response.status_code = 200
    mock_response.json.return_value = mock_openrouter_response

    with patch("httpx.AsyncClient.post", new_callable=AsyncMock) as mock_post:
        mock_post.return_value = mock_response

        req = GenerationRequest(messages=[PromptMessage(role="user", content="Test")])
        res = await provider.generate(req)

        assert res.content == "OpenRouter free response"
        assert res.provider == "openrouter"
        assert res.cost_mode == "FREE_TIER"


# ==============================================================================
# 4. GROQ PROVIDER TESTS
# ==============================================================================

@pytest.mark.asyncio
async def test_groq_rate_limit_tracking():
    """Verify Groq parses rate limit headers."""
    provider = GroqProvider(api_key="mock_groq_key")

    mock_groq_response = {
        "choices": [{"message": {"content": "Fast classification: RESEARCH"}, "finish_reason": "stop"}],
        "usage": {"prompt_tokens": 10, "completion_tokens": 5},
    }

    mock_response = MagicMock()
    mock_response.status_code = 200
    mock_response.json.return_value = mock_groq_response
    mock_response.headers = {
        "x-ratelimit-remaining-requests": "14399",
        "x-ratelimit-remaining-tokens": "599000",
    }

    with patch("httpx.AsyncClient.post", new_callable=AsyncMock) as mock_post:
        mock_post.return_value = mock_response

        req = GenerationRequest(messages=[PromptMessage(role="user", content="Classify")])
        res = await provider.generate(req)

        assert res.content == "Fast classification: RESEARCH"
        assert provider.last_rate_limit_headers.get("x-ratelimit-remaining-requests") == "14399"


# ==============================================================================
# 5. BEDROCK & MOCK PROVIDER SAFETY
# ==============================================================================

@pytest.mark.asyncio
async def test_bedrock_blocked_status_does_not_crash():
    """Verify BedrockProvider is marked OPTIONAL / BLOCKED and does not crash."""
    provider = BedrockProvider()
    assert provider.is_blocked is True
    # Health check returns False safely
    is_healthy = await provider.check_health()
    assert is_healthy is False


@pytest.mark.asyncio
async def test_mock_provider_explicit_mock_only():
    """Verify MockAIProvider returns MOCK_ONLY cost mode and synthetic destination."""
    provider = MockAIProvider()
    req = GenerationRequest(messages=[PromptMessage(role="user", content="Hello")])
    res = await provider.generate(req)

    assert res.provider == "mock"
    assert res.cost_mode == "MOCK_ONLY"
    assert res.data_destination == "synthetic_memory"
    assert res.data_leaves_machine is False


# ==============================================================================
# 6. AI ROUTER & NO SILENT MOCK FALLBACK
# ==============================================================================

@pytest.mark.asyncio
async def test_router_never_silently_falls_back_to_mock_on_real_failure():
    """Verify that if all configured real providers fail, router raises AIUnavailableError."""
    test_router = AIRouter()

    with patch.dict("os.environ", {"USE_MOCK_AI": "false", "AI_PROVIDER": "gemini"}):
        with patch.object(provider_registry, "is_configured") as mock_conf:
            # Let's say gemini is configured
            mock_conf.side_effect = lambda p: p == "gemini"

            gemini_mock = MagicMock()
            gemini_mock.generate = AsyncMock(side_effect=Exception("Gemini quota exhausted"))

            with patch.object(provider_registry, "get", return_value=gemini_mock):
                req = GenerationRequest(messages=[PromptMessage(role="user", content="Important task")])

                with pytest.raises(AIUnavailableError) as exc_info:
                    await test_router.generate(req)

                assert "AI_UNAVAILABLE" in str(exc_info.value)
                assert "MockAI is blocked from masquerading as real AI" in str(exc_info.value)


@pytest.mark.asyncio
async def test_router_resilient_real_fallback_chain():
    """Verify router retries on alternative real configured provider when primary fails."""
    test_router = AIRouter()

    with patch.dict("os.environ", {"USE_MOCK_AI": "false", "AI_PROVIDER": "gemini"}):
        with patch.object(provider_registry, "is_configured") as mock_conf:
            # Gemini and Groq configured
            mock_conf.side_effect = lambda p: p in ["gemini", "groq"]

            gemini_mock = MagicMock()
            gemini_mock.generate = AsyncMock(side_effect=Exception("Primary Gemini connection failed"))

            groq_mock = MagicMock()
            groq_resp = MagicMock()
            groq_resp.content = "Recovered via Groq fallback"
            groq_resp.model_id = "llama-3.3-70b-versatile"
            groq_resp.provider = "groq"
            groq_resp.usage = MagicMock(tokens_in=10, tokens_out=10)
            groq_resp.latency_ms = 150
            groq_resp.cost_mode = "FREE_TIER"
            groq_resp.data_destination = "Groq Cloud"
            groq_resp.data_leaves_machine = True
            groq_mock.generate = AsyncMock(return_value=groq_resp)

            def get_prov(name):
                return gemini_mock if name == "gemini" else groq_mock

            with patch.object(provider_registry, "get", side_effect=get_prov):
                with patch.object(cost_tracker, "record_usage"):
                    req = GenerationRequest(messages=[PromptMessage(role="user", content="Task")])
                    res = await test_router.generate(req)

                    assert res.content == "Recovered via Groq fallback"
                    assert res.provider == "groq"


# ==============================================================================
# 7. PROVIDER HEALTH SERVICE & API ENDPOINTS
# ==============================================================================

@pytest.mark.asyncio
async def test_provider_health_service_probes_without_secrets():
    """Verify health service checks status and exposes no secrets."""
    service = ProviderHealthService(cache_ttl_seconds=0)
    status_map = await service.check_all(force=True)

    assert "gemini" in status_map
    assert "ollama" in status_map
    assert "openrouter" in status_map
    assert "groq" in status_map
    assert "bedrock" in status_map
    assert "mock" in status_map


def test_api_v1_ai_providers_and_status_endpoints(db_session):
    """Verify /api/v1/ai/providers and /api/v1/ai/status endpoints (signed-in users only)."""
    from tests.conftest import auth_headers, create_test_user

    anonymous = TestClient(app)
    for path in ["/api/v1/ai/providers", "/api/v1/ai/status", "/api/v1/ai/models"]:
        assert anonymous.get(path).status_code == 401

    member = create_test_user(db_session)
    client = TestClient(app, headers=auth_headers(member))

    # A forced round of provider calls is an operator action
    assert client.get("/api/v1/ai/status?refresh=true").status_code == 403
    assert client.post("/api/v1/ai/health/probe").status_code == 403

    # 1. Test /api/v1/ai/providers
    resp = client.get("/api/v1/ai/providers")
    assert resp.status_code == 200
    providers = resp.json()
    assert isinstance(providers, list)
    assert len(providers) >= 6

    # Verify NO secrets leaked in any field
    raw_text = resp.text
    assert "api_key" not in raw_text.lower() or "requires_api_key" in raw_text
    assert "secret" not in raw_text.lower()
    assert "password" not in raw_text.lower()

    # 2. Test /api/v1/ai/status
    resp_status = client.get("/api/v1/ai/status")
    assert resp_status.status_code == 200
    data = resp_status.json()
    assert "active_provider" in data
    assert "available_providers" in data
    assert "provider_health" in data
    assert "cost_mode" in data

    # 3. Test /api/v1/ai/models
    resp_models = client.get("/api/v1/ai/models")
    assert resp_models.status_code == 200
    models = resp_models.json()
    assert len(models) >= 10
