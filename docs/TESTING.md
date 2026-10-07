# TAYO Verification & Testing Guide

**Document Version:** 1.0.0  
**Phase:** B1/B2 Foundation  

---

## 1. Zero-Cost Testing Mandate

Automated tests and local development must **NEVER** spend promotional Amazon Bedrock credits. All unit and integration test suites route through `MockAIProvider` with `USE_MOCK_AI=true`.

---

## 2. Test Execution Commands

From the backend root directory (`autocoldmailer/`):

### Run All Unit & Integration Tests:
```bash
.venv\Scripts\pytest.exe -v
```

### Run Static Code Quality & Linter:
```bash
.venv\Scripts\ruff.exe check .
```

### Run Static Type Checker:
```bash
.venv\Scripts\mypy.exe --explicit-package-bases app
```

---

## 3. Test Suites Overview

| Suite | File | Tests | Purpose |
| :--- | :--- | :--- | :--- |
| **Database & Tenancy** | `tests/test_database.py` | 5 | Validates multi-tenant models, relationships, foreign keys, and evidence grounding |
| **AI Abstraction** | `tests/test_ai_abstraction.py` | 6 | Validates Model Registry, Mock Provider structured generation, and Router |
| **Cost Controls** | `tests/test_cost_control.py` | 4 | Validates token pricing formulas, budget limits, and AI_KILL_SWITCH |
| **API Endpoints** | `tests/test_api_endpoints.py` | 6 | Validates `/api/v1/health`, `/api/v1/agents/status`, `/api/v1/usage/status`, and legacy endpoints |
| **Agent Runtime** | `tests/test_agent_base.py` | 2 | Validates `BaseAgent` input/output validation, retry policies, and metric recording |
| **Total** | | **23 Tests** | **100% Pass Rate** |
