# TAYO Agent Development Guide

**Document Version:** 1.0.0  
**Target:** Engineering standard for implementing specialist agents  

---

## 1. Core Principles

Every intelligent agent added to TAYO must comply with Section 0 and Section 16 of the Master Engineering Directive:

1. **Explicit Schemas:** Every agent must define strict Pydantic `input_schema` and `output_schema`.
2. **Inherit `BaseAgent`:** Subclass `app.agents.base.BaseAgent` to automatically gain lifecycle tracing, retry mechanics, schema validation, latency measurement, and execution recording.
3. **No Direct Boto3:** Never instantiate `boto3.client` directly inside an agent. Use `app.ai.routing.router` or `app.ai.prompt_manager.prompt_manager`.
4. **Structured Outputs:** Always use `router.generate_structured(request, output_schema)`.
5. **No Fabricated Facts:** Always verify and ground extracted claims in explicit evidence citations.

---

## 2. Agent Implementation Template

```python
from typing import Type, List
from pydantic import BaseModel, Field
from app.agents.base import BaseAgent, AgentContext
from app.ai.routing import router
from app.ai.schemas import GenerationRequest, PromptMessage
from app.ai.prompt_manager import prompt_manager


class MyAgentInput(BaseModel):
    source_text: str = Field(..., description="Raw text to be parsed")


class MyAgentOutput(BaseModel):
    findings: List[str] = Field(default_factory=list)
    confidence: float = Field(..., ge=0.0, le=1.0)


class MySpecialistAgent(BaseAgent):
    def __init__(self):
        super().__init__(
            name="MySpecialistAgent",
            version="1.0.0",
            group="RESEARCH",
            model_requirement="FAST",
            max_retries=2,
            timeout_seconds=30,
        )

    @property
    def input_schema(self) -> Type[BaseModel]:
        return MyAgentInput

    @property
    def output_schema(self) -> Type[BaseModel]:
        return MyAgentOutput

    @property
    def capabilities(self) -> List[str]:
        return ["specialized_task_processing"]

    async def execute(self, validated_input: MyAgentInput, context: AgentContext, db=None) -> MyAgentOutput:
        prompt = prompt_manager.get_prompt("fact_verification")
        req = GenerationRequest(
            messages=[PromptMessage(role="user", content=validated_input.source_text)],
            system_prompt=prompt.system_prompt,
            workflow_id=context.workflow_id,
            request_id=context.execution_id,
        )
        response = await router.generate_structured(req, MyAgentOutput, task_type=self.model_requirement, db=db)
        return response.parsed
```
