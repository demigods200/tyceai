from pydantic_ai import Agent, RunContext
from pydantic_ai.messages import ToolCallPart
from pydantic_ai.models.openai import OpenAIResponsesModel, OpenAIResponsesModelSettings
from pydantic_ai.toolsets import AbstractToolset, CombinedToolset

from app.agent.context import Dependencies
from app.agent.prompts import get_system_prompt
from app.agent.tools import edit_toolset, search_toolset
from app.config import settings
from app.utils.constants import MAX_TOOL_CALLS

model_settings = OpenAIResponsesModelSettings(
    openai_reasoning_effort="low",
    openai_reasoning_summary="auto",
)


agent = Agent(
    OpenAIResponsesModel(settings.MODEL),
    deps_type=Dependencies,
    model_settings=model_settings,
)


@agent.toolset
def pick_toolset(ctx: RunContext[Dependencies]) -> AbstractToolset:
    tool_calls = sum(1 for message in ctx.messages for part in message.parts if isinstance(part, ToolCallPart))
    if tool_calls >= MAX_TOOL_CALLS:
        return CombinedToolset([])

    toolset_map = {
        "search": search_toolset,
        "edit": edit_toolset,
    }
    toolsets = [toolset for ts_name, toolset in toolset_map.items() if ts_name in ctx.deps.toolsets]

    base = CombinedToolset(toolsets)
    return base


@agent.instructions
def system_prompt(ctx: RunContext[Dependencies]) -> str:
    return get_system_prompt(ctx)
