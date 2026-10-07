"""
Test BaseAgent Runtime, Lifecycle Hooks, Validation, and Metric Tracing
"""


import pytest
from pydantic import BaseModel

from app.agents.base import AgentContext, BaseAgent


class DummyInput(BaseModel):
    query: str


class DummyOutput(BaseModel):
    result: str
    confidence: float


class DummyAgent(BaseAgent):
    @property
    def input_schema(self) -> type[BaseModel]:
        return DummyInput

    @property
    def output_schema(self) -> type[BaseModel]:
        return DummyOutput

    @property
    def capabilities(self) -> list[str]:
        return ["dummy_capability"]

    async def execute(self, validated_input: BaseModel, context: AgentContext | None = None, db=None) -> DummyOutput:
        inp = validated_input if isinstance(validated_input, DummyInput) else DummyInput.model_validate(validated_input)
        return DummyOutput(result=f"Processed: {inp.query}", confidence=0.99)


@pytest.mark.asyncio
async def test_base_agent_execution_lifecycle():
    agent = DummyAgent(name="TestDummyAgent", version="1.0.0")
    output = await agent.run(input_data={"query": "Autonomous Opportunity Discovery"})

    assert isinstance(output, DummyOutput)
    assert output.result == "Processed: Autonomous Opportunity Discovery"
    assert output.confidence == 0.99


@pytest.mark.asyncio
async def test_base_agent_input_validation_error():
    agent = DummyAgent(name="TestDummyAgent")
    with pytest.raises(Exception):
        # Missing required field 'query'
        await agent.run(input_data={"wrong_field": 123})
