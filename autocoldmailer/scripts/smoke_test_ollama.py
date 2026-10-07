"""
TAYO Ollama Live Smoke Test Script
Master Engineering Directive V12.0
Verifies local Ollama server connectivity, model discovery, and local zero-cost privacy processing.
NEVER exposes sensitive local file contents.
"""

import asyncio
import sys
import time
from pathlib import Path

# Add project root to sys.path
root_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root_dir))

from dotenv import load_dotenv

load_dotenv(dotenv_path=root_dir / ".env")

from app.ai.ollama import OllamaProvider
from app.ai.schemas import GenerationRequest, PromptMessage


async def run_smoke_test():
    print("=" * 70)
    print("TAYO AI SMOKE TEST: Local Ollama Private Runtime")
    print("=" * 70)

    provider = OllamaProvider()
    print("Provider:           ollama")
    print(f"Base Endpoint:      {provider.base_url}")
    print(f"Target Model:       {provider.default_model}")

    is_running = await provider.check_health()
    print(f"Server Running:     {'YES' if is_running else 'NO'}")

    if not is_running:
        print("\nSTATUS: NOT_RUNNING")
        print("To enable Local Ollama:")
        print("  1. Download and install Ollama from https://ollama.com/")
        print("  2. Start the local server: ollama serve")
        print("  3. Pull a lightweight model: ollama pull llama3.2")
        print("  4. Re-run this smoke test.")
        return

    # Discover installed models
    models = await provider.discover_models()
    print(f"Installed Models:   {models if models else 'None detected'}")

    if not models:
        print("\nSTATUS: NO_MODELS_PULLED")
        print("Run: ollama pull llama3.2")
        return

    test_model = models[0] if provider.default_model not in models else provider.default_model
    print(f"\nExecuting local zero-cost diagnostic probe with {test_model}...")
    start_time = time.time()
    try:
        req = GenerationRequest(
            model_id=test_model,
            messages=[PromptMessage(role="user", content="Ping. Reply with: PONG")],
            max_tokens=10,
            temperature=0.0,
        )
        resp = await provider.generate(req)
        latency_ms = int((time.time() - start_time) * 1000)

        print("\nSTATUS:             HEALTHY / SUCCESS")
        print(f"Response:           {resp.content.strip()!r}")
        print(f"Latency:            {latency_ms} ms")
        print(f"Tokens In:          {resp.usage.tokens_in}")
        print(f"Tokens Out:         {resp.usage.tokens_out}")
        print(f"Cost Mode:          {resp.cost_mode}")
        print(f"Data Destination:   {resp.data_destination}")
        print(f"Data Leaves Local:  {resp.data_leaves_machine}")
    except Exception as e:
        print("\nSTATUS:             PROBE FAILED")
        print(f"Error:              {e}")


if __name__ == "__main__":
    asyncio.run(run_smoke_test())
