# TAYO Cost Control & Budget Guardrails

**Document Version:** 1.0.0  
**Phase:** B1/B2 Foundation  

---

## 1. Limited Capital Mandate

Promotional AWS credits represent limited seed capital. Every inference call incurs hard capital expenditure. The platform implements automated circuit breakers to guarantee runaway loops cannot exhaust account credits.

---

## 2. Guardrail Thresholds & Limits

Configured via environment variables:

| Setting | Default | Purpose |
| :--- | :--- | :--- |
| `MAX_DAILY_AI_COST` | `$10.00` | Hard cap on cumulative inference expenditure per 24-hour UTC window |
| `MAX_MONTHLY_AI_COST` | `$100.00` | Hard cap on cumulative monthly expenditure |
| `MAX_REQUEST_COST` | `$0.50` | Maximum allowable spend for a single inference generation |
| `MAX_USER_DAILY_REQUESTS` | `500` | Per-user limit, in any 24 hours, on requests that call a language model (see section 4) |
| `AI_KILL_SWITCH` | `false` | Global emergency kill switch; immediately halts all inference calls |

---

## 3. Enforcement Logic

```mermaid
flowchart TD
    Req[Incoming Generation Request] --> KillSwitch{AI_KILL_SWITCH == true?}
    KillSwitch -- Yes --> KillErr[Block: KillSwitchActiveError]
    KillSwitch -- No --> CostEst[Estimate Prompt + Output Cost]
    CostEst --> ReqCheck{Estimated Cost > MAX_REQUEST_COST?}
    ReqCheck -- Yes --> ReqErr[Block: BudgetExceededError]
    ReqCheck -- No --> DailyCheck{Daily Spend + Cost > MAX_DAILY_AI_COST?}
    DailyCheck -- Yes --> DailyErr[Block: BudgetExceededError / Switch to Economical Model]
    DailyCheck -- No --> Exec[Execute Inference via AI Router]
    Exec --> Record[Record AIUsage & Update Spend Counters]
```

### 3.1 Real-Time Cost Calculation
The cost for model $m$ with input tokens $T_{\text{in}}$ and output tokens $T_{\text{out}}$ is calculated as:
$$\text{Cost} = \left(\frac{T_{\text{in}}}{1000} \times P_{\text{in}}^{(m)}\right) + \left(\frac{T_{\text{out}}}{1000} \times P_{\text{out}}^{(m)}\right)$$

Every transaction is persisted in `ai_usage` and tracked across real-time in-memory accumulators exposed at `GET /api/v1/usage/status` (operator accounts only).

---

## 4. Per-User Limits on Routes That Spend Money

The budget above caps what the language models cost in total. It does not cover web search and scraping (Tavily, Exa, Firecrawl), and it does not stop one account from using the whole budget. So every route that starts paid work needs a session token and is counted per user (`app/rate_limit.py`). Past a limit the route answers `429` with a plain message and a `Retry-After` header, and no paid work is started.

| Setting | Default | What it limits |
| :--- | :--- | :--- |
| `DISCOVERY_USER_MINUTE_LIMIT` | `3` | Paid discovery calls by one user in any 60 seconds |
| `DISCOVERY_USER_DAILY_LIMIT` | `20` | Paid discovery calls by one user in any 24 hours |
| `DISCOVERY_GLOBAL_DAILY_LIMIT` | `200` | Paid discovery calls by all users together in any 24 hours, so that opening more accounts does not buy more calls |
| `MAX_USER_MINUTE_REQUESTS` | `20` | Requests by one user that call a language model, in any 60 seconds |
| `MAX_USER_DAILY_REQUESTS` | `500` | The same, in any 24 hours |
| `MAX_UPLOAD_BYTES` | `5242880` | Largest resume or CV the upload route accepts (larger answers `413`) |

Counted as paid discovery: `POST /api/v1/opportunities/discover-interactive` (any signed-in user), and for operator accounts `POST /api/v1/opportunities/discover`, `POST /api/v1/opportunities/scheduler/run-now` and every live integration probe (`POST /api/v1/integrations/health/probe`, `GET /api/v1/integrations?refresh=true`, `GET /api/v1/integrations/health?force=true`). A probe is counted because checking Tavily, Exa or Firecrawl is itself a billed request. Reading the integration status without `refresh` or `force` never starts a probe.

Counted as language-model requests: `POST /api/v1/profile/documents/upload` and `POST /api/v1/outreach/drafts/generate`.

How the count works:

- Every allowed call is written to the service's own database (table `audit_logs`, action `PAID_CALL`), so the count survives a restart and is shared by all workers. It is also kept in process memory, which keeps the limit working if the database cannot be reached.
- The windows are rolling: "daily" means the last 24 hours, not a calendar day.
- A call is counted before the paid work starts. A call that fails afterwards still counts.
- `0` blocks that kind of call completely. A value that is not a whole number, or is negative, falls back to the default. There is no "unlimited" setting.
- With several workers, two requests arriving at the same instant can both pass, so the real ceiling is the configured number plus at most one call per extra worker.
