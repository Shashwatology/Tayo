"""
TAYO Live AI Activation Audit Script
Evaluates real operational status of Gemini, Groq, OpenRouter, Ollama, and Bedrock.
NEVER prints secrets.
"""

import asyncio
import sys
from pathlib import Path

from dotenv import load_dotenv

# Load .env
root_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(root_dir))
load_dotenv(root_dir / ".env")

from app.ai.bedrock import BedrockProvider
from app.ai.gemini import GeminiProvider
from app.ai.groq import GroqProvider
from app.ai.ollama import OllamaProvider
from app.ai.openrouter import OpenRouterProvider


async def audit():
    results = []

    # 1. Gemini
    gem = GeminiProvider()
    gem_cfg = gem.is_configured
    gem_reach = False
    if gem_cfg:
        try:
            gem_reach = await gem.check_health()
        except Exception:
            gem_reach = False
    results.append(("Gemini", gem_cfg, gem_reach, "PASS" if gem_reach else ("FAIL" if gem_cfg else "N/A"), "HEALTHY" if gem_reach else ("ERROR" if gem_cfg else "NOT_CONFIGURED")))

    # 2. Groq
    grq = GroqProvider()
    grq_cfg = grq.is_configured
    grq_reach = False
    if grq_cfg:
        try:
            grq_reach = await grq.check_health()
        except Exception:
            grq_reach = False
    results.append(("Groq", grq_cfg, grq_reach, "PASS" if grq_reach else ("FAIL" if grq_cfg else "N/A"), "HEALTHY" if grq_reach else ("ERROR" if grq_cfg else "NOT_CONFIGURED")))

    # 3. OpenRouter
    opr = OpenRouterProvider()
    opr_cfg = opr.is_configured
    opr_reach = False
    if opr_cfg:
        try:
            opr_reach = await opr.check_health()
        except Exception:
            opr_reach = False
    results.append(("OpenRouter", opr_cfg, opr_reach, "PASS" if opr_reach else ("FAIL" if opr_cfg else "N/A"), "HEALTHY" if opr_reach else ("ERROR" if opr_cfg else "NOT_CONFIGURED")))

    # 4. Ollama
    oll = OllamaProvider()
    oll_reach = await oll.check_health()
    results.append(("Ollama", True, oll_reach, "PASS" if oll_reach else "NOT_RUNNING", "HEALTHY" if oll_reach else "NOT_RUNNING"))

    # 5. Bedrock
    bed = BedrockProvider()
    results.append(("Bedrock", bed.is_configured, False, "NOT_TESTED", "BLOCKED"))

    print("=" * 75)
    print(f"{'Provider':<12} | {'Configured':<10} | {'Reachable':<9} | {'Smoke Tested':<12} | {'Status':<14}")
    print("=" * 75)
    for p, c, r, s, st in results:
        print(f"{p:<12} | {str(c):<10} | {str(r):<9} | {s:<12} | {st:<14}")
    print("=" * 75)


if __name__ == "__main__":
    asyncio.run(audit())
