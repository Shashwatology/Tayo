"""
Test AI Provider Abstraction, Mock Provider, Model Registry, and Router
"""

import pytest
from pydantic import BaseModel, Field

from app.ai.bedrock import BedrockProvider
from app.ai.mock_provider import MockAIProvider
from app.ai.model_registry import registry
from app.ai.provider import AIProvider
from app.ai.routing import router
from app.ai.schemas import (
    EmbeddingRequest,
    GenerationRequest,
    PromptMessage,
)


class SampleProfileExtraction(BaseModel):
    candidate_name: str
    identified_skills: list[str] = Field(default_factory=list)
    confidence: float = 0.95


@pytest.mark.asyncio
async def test_model_registry():
    models = registry.list_models()
    assert len(models) >= 4
    model_ids = [m.model_id for m in models]
    assert "eu.anthropic.claude-3-5-sonnet-20240620-v1:0" in model_ids
    assert "mock-model-v1" in model_ids

    sonnet = registry.get_model("eu.anthropic.claude-3-5-sonnet-20240620-v1:0")
    assert sonnet.reasoning_capability == "DEEP_REASONING"
    assert sonnet.cost_class == "MID_TIER"


@pytest.mark.asyncio
async def test_mock_provider_text_generation():
    provider = MockAIProvider()
    assert provider.provider_name == "mock"

    req = GenerationRequest(
        messages=[PromptMessage(role="user", content="Summarize applicant achievements.")],
        model_id="mock-model-v1",
    )
    resp = await provider.generate(req)
    assert resp.content != ""
    assert resp.model_id == "mock-model-v1"
    assert resp.usage.total_tokens > 0
    assert resp.usage.estimated_cost_usd == 0.0


@pytest.mark.asyncio
async def test_mock_provider_structured_generation():
    provider = MockAIProvider()
    req = GenerationRequest(
        messages=[PromptMessage(role="user", content="Extract skills from text.")],
        model_id="mock-model-v1",
    )
    resp = await provider.generate_structured(req, SampleProfileExtraction)
    assert isinstance(resp.parsed, SampleProfileExtraction)
    assert resp.parsed.candidate_name != ""
    assert resp.parsed.confidence >= 0.0


@pytest.mark.asyncio
async def test_mock_provider_embeddings():
    provider = MockAIProvider()
    req = EmbeddingRequest(texts=["Machine Learning", "Computer Vision"])
    resp = await provider.embed(req)
    assert len(resp.embeddings) == 2
    assert len(resp.embeddings[0]) == 1536


@pytest.mark.asyncio
async def test_ai_router_with_mock():
    # Force mock provider via task routing
    req = GenerationRequest(
        messages=[PromptMessage(role="user", content="Determine research fit.")],
    )
    resp = await router.generate(req, task_type="REASONING")
    assert resp.content != ""
    assert resp.usage.total_tokens > 0


@pytest.mark.asyncio
async def test_bedrock_provider_interface_conformance():
    bedrock = BedrockProvider()
    assert isinstance(bedrock, AIProvider)
    assert bedrock.provider_name == "bedrock"
    assert bedrock.region_name in ["eu-north-1", "us-east-1"]
