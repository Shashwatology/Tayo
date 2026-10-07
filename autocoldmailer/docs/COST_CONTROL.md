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
| `MAX_USER_DAILY_REQUESTS` | `500` | Tenant/user rate limit per calendar day |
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

Every transaction is persisted in `ai_usage` and tracked across real-time in-memory accumulators exposed at `GET /api/v1/usage/status`.
