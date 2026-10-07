# TAYO Credential & Key Requirements Guide
**Master Engineering Directive V12.0**

This document provides complete, transparent guidance on which credentials are required, why they are needed, where they must be configured, their current status, and whether user action is required.

> **CRITICAL SECURITY MANDATE:**
> - Never paste API keys into chat prompts.
> - Never commit API keys or `.env` to Git.
> - Credentials are loaded strictly from the local, git-ignored `.env` file at `autocoldmailer/.env`.

---

## 1. Provider Credential Breakdown

### 1.1 Google Gemini API
- **Required?**: Recommended for primary free cloud inference (or user can use Ollama/Groq instead).
- **Why?**: Powers opportunity research, skill extraction, complex reasoning, and 1M token context windows.
- **Where to Configure**: `autocoldmailer/.env`
- **Variable**: `GEMINI_API_KEY`
- **How to Obtain**: Free developer tier at [Google AI Studio](https://aistudio.google.com/).
- **Current Status**: `NOT CONFIGURED`
- **User Action Required**:
  Add `GEMINI_API_KEY=your_key` to `autocoldmailer/.env` if you wish to activate Google Gemini free tier.

---

### 1.2 Local Ollama (Offline / Private)
- **Required?**: Optional (alternative to cloud AI).
- **Why?**: 100% private resume parsing and document analysis. Guarantees no user data leaves the machine.
- **Where to Configure**: Local runtime (`http://localhost:11434`), configurable via `OLLAMA_BASE_URL` in `autocoldmailer/.env`.
- **API Key Required?**: NO.
- **How to Install**: Download from [ollama.com](https://ollama.com/) and run `ollama serve && ollama pull llama3.2`.
- **Current Status**: `NOT RUNNING` (Ollama service not running on port 11434).
- **User Action Required**:
  Install Ollama and run `ollama serve` if you wish to run completely local, zero-cost private inference.

---

### 1.3 OpenRouter Multi-Model Gateway
- **Required?**: Optional (secondary cloud backup).
- **Why?**: Access to free-tier open models (`meta-llama/llama-3.2-3b-instruct:free`, `deepseek/deepseek-r1:free`).
- **Where to Configure**: `autocoldmailer/.env`
- **Variable**: `OPENROUTER_API_KEY`
- **How to Obtain**: Free account at [openrouter.ai](https://openrouter.ai/). Includes 50 free model requests/day.
- **Current Status**: `NOT CONFIGURED`
- **User Action Required**:
  Add `OPENROUTER_API_KEY=your_key` to `autocoldmailer/.env` if you wish to use OpenRouter free models.

---

### 1.4 Groq LPU (Ultra-Fast Inference)
- **Required?**: Optional (recommended for ultra-low-latency classification).
- **Why?**: Instant classification and ranking with sub-second latency.
- **Where to Configure**: `autocoldmailer/.env`
- **Variable**: `GROQ_API_KEY`
- **How to Obtain**: Free account at [console.groq.com](https://console.groq.com/).
- **Current Status**: `NOT CONFIGURED`
- **User Action Required**:
  Add `GROQ_API_KEY=your_key` to `autocoldmailer/.env` if you wish to enable ultra-fast Groq LPU inference.

---

### 1.5 Amazon Bedrock
- **Required?**: NO (currently blocked).
- **Why?**: Retained as optional production cloud provider for when AWS account access is resolved.
- **Where to Configure**: `autocoldmailer/.env` (`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `BEDROCK_REGION`)
- **Current Status**: `BLOCKED / OPTIONAL` (`BEDROCK_BLOCKED=true`)
- **User Action Required**:
  NONE. Do not attempt to use Bedrock until AWS account access is restored.

---

## 2. Unneeded Credentials (DO NOT PROVIDE)
The following are NOT directly integrated or required by TAYO:
- **Firebase**: Not used.
- **OpenAI API Key**: Not needed (OpenAI models accessible via OpenRouter if desired).
- **Anthropic Claude API Key**: Not needed directly (Bedrock / OpenRouter handle Claude).
- **Kimi / Moonshot API Key**: Not needed.
