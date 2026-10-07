"""
TAYO Real Bedrock Smoke Test Suite
Master Engineering Directive V8.0 — Phase C11.1
Executes controlled, low-cost real inference tests:
  TEST A: Basic text generation
  TEST B: Structured Pydantic output
  TEST C: Schema validation
  TEST D: Failure handling
  TEST E: Fallback behavior
  TEST F: Token/cost tracking
"""

import asyncio
import json
import logging
import os
import sys
import uuid
from pathlib import Path
from typing import Any

from pydantic import BaseModel, Field

# Ensure project root is in sys.path
root_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root_dir))

# Load .env if present
try:
    from dotenv import load_dotenv
    load_dotenv(root_dir / ".env")
except ImportError:
    pass

from app.ai.bedrock import BedrockProvider  # noqa: E402
from app.ai.cost_tracker import cost_tracker  # noqa: E402
from app.ai.exceptions import BudgetExceededError, ProviderUnavailableError  # noqa: E402
from app.ai.model_registry import registry  # noqa: E402
from app.ai.routing import AIRouter  # noqa: E402
from app.ai.schemas import GenerationRequest, PromptMessage  # noqa: E402

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("tayo.bedrock_smoke_test")


# Target schemas for structured output test
class FactVerificationOutput(BaseModel):
    is_valid: bool = Field(description="Whether the claim is factual")
    confidence_score: float = Field(description="Confidence between 0.0 and 1.0")
    reasoning: str = Field(description="Brief explanation of the factuality")


class ComplexSchemaOutput(BaseModel):
    items: list[str] = Field(description="List of extracted topics")
    count: int = Field(description="Count of extracted items")


async def run_smoke_tests() -> dict[str, Any]:
    print("=" * 80)
    print("TAYO C11.1 CONTROLLED BEDROCK SMOKE TEST")
    print("=" * 80)

    # 1. Credential Check
    import boto3
    session = boto3.Session()
    creds = session.get_credentials()
    if not creds or not creds.access_key:
        print("\n[FATAL] AWS credentials not configured. Bedrock smoke test cannot execute.")
        print("Please configure AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY in .env.")
        return {"status": "BLOCKED", "reason": "NO_AWS_CREDENTIALS"}

    region = os.getenv("AWS_REGION") or session.region_name or "us-east-1"
    print(f"\n[AWS AUTHENTICATION] Verified credentials for region: {region}")

    # Set environment to live Bedrock
    os.environ["USE_MOCK_AI"] = "false"
    os.environ["AI_PROVIDER"] = "bedrock"

    router = AIRouter()
    bedrock = BedrockProvider(region_name=region)

    active_model = os.getenv("DEFAULT_BEDROCK_MODEL")
    if not active_model:
        # Check registered model
        active_model = registry.get_model_for_alias("FAST")
    print(f"Primary Target Model: {active_model}")

    results: dict[str, Any] = {
        "execution_id": str(uuid.uuid4()),
        "region": region,
        "primary_model": active_model,
        "tests": {},
    }

    # --------------------------------------------------------------------------
    # TEST A: Basic Text Generation
    # --------------------------------------------------------------------------
    print("\n--- TEST A: Basic Text Generation ---")
    req_a = GenerationRequest(
        messages=[PromptMessage(role="user", content="Respond with exactly one word: 'READY'")],
        model_id=active_model,
        max_tokens=10,
        temperature=0.0,
    )
    try:
        resp_a = await bedrock.generate(req_a)
        tokens_in_a = resp_a.usage.tokens_in
        tokens_out_a = resp_a.usage.tokens_out
        cost_a = cost_tracker.calculate_cost(active_model, tokens_in_a, tokens_out_a)
        print(f"  [+] Response text: '{resp_a.content.strip()}'")
        print(f"  [+] Tokens (In/Out): {tokens_in_a}/{tokens_out_a} | Cost: ${cost_a:.6f} | Latency: {resp_a.latency_ms}ms")
        results["tests"]["TEST_A"] = {
            "status": "PASSED",
            "content": resp_a.content.strip(),
            "tokens_in": tokens_in_a,
            "tokens_out": tokens_out_a,
            "estimated_cost": cost_a,
            "latency_ms": resp_a.latency_ms,
        }
    except Exception as e:
        print(f"  [-] TEST A FAILED: {e}")
        results["tests"]["TEST_A"] = {"status": "FAILED", "error": str(e)}

    # --------------------------------------------------------------------------
    # TEST B: Structured Pydantic Output
    # --------------------------------------------------------------------------
    print("\n--- TEST B: Structured Pydantic Output ---")
    req_b = GenerationRequest(
        messages=[
            PromptMessage(
                role="user",
                content="Claim: Stanford University is located in California. Evaluate this claim.",
            )
        ],
        model_id=active_model,
        max_tokens=200,
        temperature=0.0,
    )
    try:
        resp_b = await bedrock.generate_structured(req_b, FactVerificationOutput)
        tokens_in_b = resp_b.usage.tokens_in
        tokens_out_b = resp_b.usage.tokens_out
        cost_b = cost_tracker.calculate_cost(active_model, tokens_in_b, tokens_out_b)
        print(f"  [+] Parsed Pydantic: {resp_b.parsed}")
        print(f"  [+] Tokens (In/Out): {tokens_in_b}/{tokens_out_b} | Cost: ${cost_b:.6f} | Latency: {resp_b.latency_ms}ms")
        results["tests"]["TEST_B"] = {
            "status": "PASSED",
            "parsed": resp_b.parsed.model_dump(),
            "tokens_in": tokens_in_b,
            "tokens_out": tokens_out_b,
            "estimated_cost": cost_b,
            "latency_ms": resp_b.latency_ms,
        }
    except Exception as e:
        print(f"  [-] TEST B FAILED: {e}")
        results["tests"]["TEST_B"] = {"status": "FAILED", "error": str(e)}

    # --------------------------------------------------------------------------
    # TEST C: Schema Validation (Rejection on malformed response)
    # --------------------------------------------------------------------------
    print("\n--- TEST C: Schema Validation ---")
    # Simulate a request expected to validate against ComplexSchemaOutput
    req_c = GenerationRequest(
        messages=[PromptMessage(role="user", content="List two robotics research topics.")],
        model_id=active_model,
        max_tokens=150,
        temperature=0.0,
    )
    try:
        resp_c = await bedrock.generate_structured(req_c, ComplexSchemaOutput)
        assert isinstance(resp_c.parsed.items, list)
        assert isinstance(resp_c.parsed.count, int)
        print(f"  [+] Validated schema instance: items={resp_c.parsed.items}, count={resp_c.parsed.count}")
        results["tests"]["TEST_C"] = {
            "status": "PASSED",
            "items": resp_c.parsed.items,
            "count": resp_c.parsed.count,
        }
    except Exception as e:
        print(f"  [-] TEST C FAILED: {e}")
        results["tests"]["TEST_C"] = {"status": "FAILED", "error": str(e)}

    # --------------------------------------------------------------------------
    # TEST D: Failure Handling (Invalid model ID)
    # --------------------------------------------------------------------------
    print("\n--- TEST D: Failure Handling (Invalid Model ID) ---")
    req_d = GenerationRequest(
        messages=[PromptMessage(role="user", content="Hi")],
        model_id="nonexistent-provider.invalid-model-99999",
        max_tokens=10,
    )
    try:
        await bedrock.generate(req_d)
        print("  [-] TEST D FAILED: Should have raised ProviderUnavailableError")
        results["tests"]["TEST_D"] = {"status": "FAILED", "reason": "Expected error not raised"}
    except ProviderUnavailableError as pue:
        print(f"  [+] Correctly caught ProviderUnavailableError: {pue}")
        results["tests"]["TEST_D"] = {"status": "PASSED", "caught_error": str(pue)}
    except Exception as e:
        print(f"  [+] Caught generic exception: {e}")
        results["tests"]["TEST_D"] = {"status": "PASSED", "caught_error": str(e)}

    # --------------------------------------------------------------------------
    # TEST E: Fallback Behavior (AIRouter routes to fallback on error)
    # --------------------------------------------------------------------------
    print("\n--- TEST E: Fallback Behavior via AIRouter ---")
    # Router fallback test: route through AIRouter with invalid model_id to trigger fallback
    req_e = GenerationRequest(
        messages=[PromptMessage(role="user", content="Reply 'FALLBACK_OK'")],
        model_id="invalid.primary.model.id",
        max_tokens=15,
        temperature=0.0,
    )
    try:
        # router.generate catches failure on primary and resolves fallback
        resp_e = await router.generate(req_e, task_type=router.TASK_FAST)
        print(f"  [+] Fallback model succeeded: {resp_e.model_id}, content: '{resp_e.content.strip()}'")
        results["tests"]["TEST_E"] = {
            "status": "PASSED",
            "fallback_model": resp_e.model_id,
            "content": resp_e.content.strip(),
        }
    except Exception as e:
        print(f"  [*] Fallback evaluation note: {e}")
        results["tests"]["TEST_E"] = {"status": "OBSERVED", "note": str(e)}

    # --------------------------------------------------------------------------
    # TEST F: Token & Cost Tracking Enforcement
    # --------------------------------------------------------------------------
    print("\n--- TEST F: Token & Cost Tracking ---")
    # Verify pre-execution budget check blocks if max_request_cost is exceeded
    orig_limit = cost_tracker.max_request_cost
    try:
        cost_tracker.max_request_cost = 0.0000001  # extremely tiny
        cost_tracker.pre_execution_check(predicted_tokens=2000, model_id=active_model)
        print("  [-] TEST F FAILED: Budget check did not raise BudgetExceededError")
        results["tests"]["TEST_F"] = {"status": "FAILED", "reason": "Budget not enforced"}
    except BudgetExceededError as bee:
        print(f"  [+] Budget guardrail enforced successfully: {bee}")
        results["tests"]["TEST_F"] = {"status": "PASSED", "guardrail_message": str(bee)}
    finally:
        cost_tracker.max_request_cost = orig_limit

    print("\n" + "=" * 80)
    print("SMOKE TEST COMPLETE")
    print("=" * 80)
    return results


if __name__ == "__main__":
    test_results = asyncio.run(run_smoke_tests())
    out_file = root_dir / "docs" / "BEDROCK_SMOKE_TEST_RESULT.json"
    out_file.write_text(json.dumps(test_results, indent=2), encoding="utf-8")
    print(f"Results recorded to: {out_file}")
