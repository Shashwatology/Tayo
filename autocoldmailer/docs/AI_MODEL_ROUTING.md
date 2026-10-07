# TAYO AI Model Routing & Bedrock Architecture

**Document Version:** 1.0.0  
**Primary Gateway:** Amazon Bedrock Runtime (`eu-north-1` Stockholm)  
**Provider Interface:** Model-Agnostic Converse API  

---

## 1. Provider Abstraction Architecture

Agents never instantiate raw AWS boto3 clients. All inference passes through the four-layer gateway:

$$\text{Agent} \to \text{AI Router} \to \text{Model Registry} \to \text{Bedrock Provider} \to \text{AWS Bedrock Runtime}$$

```mermaid
graph LR
    Agent[Agent Logic] --> Router[AIRouter]
    Router --> Registry[ModelRegistry]
    Router --> Tracker[CostTracker]
    Tracker --> Bedrock[BedrockProvider]
    Tracker -.->|USE_MOCK_AI=true| Mock[MockAIProvider]
    Bedrock --> AWSBedrock[AWS Bedrock Converse API]
```

---

## 2. Model Registry & Capabilities

| Model ID | Provider | Cost Class | Reasoning Class | Context | In Cost / 1k | Out Cost / 1k | Task Suitability |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `eu.anthropic.claude-3-5-sonnet-20240620-v1:0` | Bedrock | Mid-Tier | Deep Reasoning | 200,000 | $0.00300 | $0.01500 | Multi-dimensional matching, research synthesis, complex outreach drafting |
| `eu.anthropic.claude-3-haiku-20240307-v1:0` | Bedrock | Economical | Fast | 200,000 | $0.00025 | $0.00125 | Skills extraction, classification, action planning |
| `amazon.nova-micro-v1:0` | Bedrock | Ultra-Economical | Fast | 128,000 | $0.000035| $0.00014 | Basic normalization, entity extraction, filtering |
| `amazon.titan-embed-text-v2:0` | Bedrock | Economical | Standard | 8,192 | $0.000020| $0.00000 | Semantic profile & opportunity vector embeddings |
| `mock-model-v1` | Mock | Zero-Cost | Standard | 128,000 | $0.00000 | $0.00000 | Automated tests, CI, local offline development |

---

## 3. Intelligent Routing & Fallback Policies

1. **Task-Based Dispatch:**
   - `TASK_FAST`: Routes to Claude 3 Haiku or Nova Micro (latency < 800ms, cost < $0.001/call).
   - `TASK_EXTRACTION`: Routes to Haiku with JSON schema constraints.
   - `TASK_REASONING`: Routes to Claude 3.5 Sonnet with deep reasoning chains.
   - `TASK_RESEARCH`: Routes to Claude 3.5 Sonnet for long-context lab dossiers.
2. **Schema Validation & Fallback:**
   - If structured output parsing fails on an economical model, the router retries with the primary reasoning model (`eu.anthropic.claude-3-5-sonnet-20240620-v1:0`).
   - If the Bedrock service returns a throttling or capacity error, the router shifts down the priority rank to the next eligible model in the registry.
3. **Zero-Cost Mock Mode:**
   - Setting `USE_MOCK_AI=true` or running tests automatically routes to `MockAIProvider`. Tests never spend promotional Bedrock credits.
