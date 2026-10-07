"""
TAYO Live Bedrock Model Discovery & Inventory Script
Master Engineering Directive V8.0 — Phase C11.1
Safely probes AWS Bedrock to identify accessible and invocable models without exposing secrets.
"""

import logging
import os
import sys
from pathlib import Path
from typing import Any

# Ensure project root is in sys.path
root_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root_dir))

# Load .env if present
try:
    from dotenv import load_dotenv
    load_dotenv(root_dir / ".env")
except ImportError:
    pass

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("tayo.bedrock_discovery")


def probe_bedrock_access() -> dict[str, Any]:
    """Inspects AWS credentials safely and queries Bedrock model inventory."""
    import boto3
    from botocore.exceptions import ClientError

    session = boto3.Session()
    creds = session.get_credentials()

    if not creds or not creds.access_key:
        return {
            "authenticated": False,
            "error": "No AWS credentials found. Configure AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY in .env or ~/.aws/credentials",
            "region": session.region_name,
            "models": [],
        }

    region = os.getenv("AWS_REGION") or session.region_name or "us-east-1"
    report: dict[str, Any] = {
        "authenticated": True,
        "region": region,
        "error": None,
        "models": [],
    }

    try:
        bedrock_client = boto3.client("bedrock", region_name=region)
        runtime_client = boto3.client("bedrock-runtime", region_name=region)
    except Exception as e:
        report["error"] = f"Failed to instantiate Bedrock clients: {e}"
        return report

    try:
        response = bedrock_client.list_foundation_models()
        model_summaries = response.get("modelSummaries", [])
    except ClientError as e:
        report["error"] = f"Failed to list foundation models in {region}: {e.response.get('Error', {}).get('Message', str(e))}"
        return report
    except Exception as e:
        report["error"] = f"Unexpected error listing models: {e}"
        return report

    print(f"\n[BEDROCK DISCOVERY] Found {len(model_summaries)} total foundation models in {region}.")

    # Focus on candidate providers: Anthropic, Amazon, Meta, Mistral
    relevant_providers = {"Anthropic", "Amazon", "Meta", "Mistral", "Cohere", "AI21"}
    discovered_models = []

    for m in model_summaries:
        provider = m.get("providerName", "Unknown")
        model_id = m.get("modelId", "")
        model_name = m.get("modelName", "")
        input_modalities = m.get("inputModalities", [])
        output_modalities = m.get("outputModalities", [])
        inference_types = m.get("inferenceTypesSupported", [])

        # We care primarily about ON_DEMAND inference models
        if "ON_DEMAND" not in inference_types:
            continue

        if provider not in relevant_providers:
            continue

        entry = {
            "model_id": model_id,
            "model_name": model_name,
            "provider": provider,
            "region": region,
            "input_modalities": input_modalities,
            "output_modalities": output_modalities,
            "status": "CATALOGUED",
            "converse_supported": "TEXT" in output_modalities,
            "vision_supported": "IMAGE" in input_modalities,
            "embedding_supported": "EMBEDDING" in output_modalities,
            "invocable": False,
            "test_error": None,
        }
        discovered_models.append(entry)

    # Now perform a dry invocation test on a curated subset to determine actual access
    print("\n[BEDROCK ACCESS AUDIT] Testing live invocation access on top candidate models...")
    for entry in discovered_models:
        # Test models that are text or multimodal
        mid = entry["model_id"]
        # Only probe standard text models for Converse test
        if not entry["converse_supported"]:
            continue

        # Simple lightweight probe
        test_payload = {
            "modelId": mid,
            "messages": [{"role": "user", "content": [{"text": "Reply with 'OK'"}]}],
            "inferenceConfig": {"maxTokens": 5, "temperature": 0.0},
        }
        try:
            runtime_client.converse(**test_payload)
            entry["invocable"] = True
            entry["status"] = "INVOCABLE"
            print(f"  [+] INVOCABLE: {mid}")
        except ClientError as ce:
            err_code = ce.response.get("Error", {}).get("Code", "")
            err_msg = ce.response.get("Error", {}).get("Message", "")
            entry["test_error"] = f"{err_code}: {err_msg}"
            if "AccessDeniedException" in err_code or "access" in err_msg.lower():
                entry["status"] = "REQUIRES_ACCESS"
            elif "ValidationException" in err_code:
                entry["status"] = "NOT_SUPPORTED_FOR_CONVERSE"
            else:
                entry["status"] = f"BLOCKED_{err_code}"
            print(f"  [-] {entry['status']}: {mid} ({err_code})")
        except Exception as e:
            entry["status"] = "ERROR"
            entry["test_error"] = str(e)
            print(f"  [-] ERROR: {mid} ({e})")

    report["models"] = discovered_models
    return report


def generate_inventory_markdown(report: dict[str, Any], output_path: Path):
    """Generates docs/BEDROCK_MODEL_INVENTORY.md."""
    lines = [
        "# TAYO Amazon Bedrock Model Inventory",
        "*Canonical Model Access & Capability Matrix*",
        "*Phase C11.1 Live Discovery Audit*",
        "",
        f"- **Authentication Verified**: {report['authenticated']}",
        f"- **Region**: {report.get('region', 'UNKNOWN')}",
    ]
    if report.get("error"):
        lines.append(f"- **Audit Error**: `{report['error']}`")

    lines.extend([
        "",
        "| Model Name | Provider | Model ID | Region | Converse? | Vision? | Status | Invocable? |",
        "| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |",
    ])

    for m in report.get("models", []):
        lines.append(
            f"| {m['model_name']} | {m['provider']} | `{m['model_id']}` | {m['region']} | "
            f"{'Yes' if m['converse_supported'] else 'No'} | "
            f"{'Yes' if m['vision_supported'] else 'No'} | "
            f"**{m['status']}** | {'YES' if m['invocable'] else 'NO'} |"
        )

    lines.append("")
    output_path.write_text("\n".join(lines), encoding="utf-8")
    print(f"\n[REPORT GENERATED] Saved inventory to: {output_path}")


if __name__ == "__main__":
    rep = probe_bedrock_access()
    inv_file = root_dir / "docs" / "BEDROCK_MODEL_INVENTORY.md"
    generate_inventory_markdown(rep, inv_file)
    print("\nModel Discovery Summary:")
    print(f"  Authenticated: {rep['authenticated']}")
    print(f"  Total Catalogued: {len(rep['models'])}")
    invocable_count = sum(1 for m in rep['models'] if m.get('invocable'))
    print(f"  Invocable Models: {invocable_count}")
