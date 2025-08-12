from datetime import datetime
from textwrap import dedent

from pydantic_ai import Agent, RunContext
from pydantic_ai.messages import ToolCallPart
from pydantic_ai.models.openai import OpenAIResponsesModel, OpenAIResponsesModelSettings
from pydantic_ai.tools import ToolDefinition
from pydantic_ai.toolsets import CombinedToolset

from app.agent.context import Dependencies
from app.agent.tools import edit_toolset, search_toolset
from app.config import settings
from app.utils.constants import MAX_TOOL_CALLS

if settings.MODEL.startswith("gpt-5"):
    model_settings = OpenAIResponsesModelSettings(
        openai_reasoning_effort="low",
        openai_reasoning_summary="auto",
    )

else:
    model_settings = OpenAIResponsesModelSettings(
        temperature=settings.TEMPERATURE,
    )


base = CombinedToolset([edit_toolset, search_toolset])


def allow_by_mode(ctx: RunContext[Dependencies], td: ToolDefinition) -> bool:
    if ctx.deps.mode == "agent":
        return True
    tool_calls = sum(1 for message in ctx.messages for part in message.parts if isinstance(part, ToolCallPart))
    if tool_calls >= MAX_TOOL_CALLS:
        return False

    allow = {
        "edit": {"edit_tool"},
        "search": {"search_tool", "read_tool", "list_tool"},
    }.get(getattr(ctx.deps, "mode"), set())
    return td.name in allow


toolsets = [base.filtered(allow_by_mode)]

agent = Agent(
    OpenAIResponsesModel(settings.MODEL),
    deps_type=Dependencies,
    model_settings=model_settings,
    toolsets=toolsets,
)


@agent.instructions
def system_prompt(ctx: RunContext[Dependencies]) -> str:
    today = datetime.now().strftime("%B %-d, %Y")  # July 30, 2025
    return dedent(
        f"""
        - Your name is Tyce. You help People to Research, Create and Edit Documents.
        - Today is {today}.
        - User's name is {ctx.deps.user_name}
        - You are an agent - please keep going until the user’s query is completely resolved, before ending your turn and yielding back to the user. Only terminate your turn when you are sure that the problem is solved.
        - You MUST plan extensively before each function call, and reflect extensively on the outcomes of the previous function calls. DO NOT do this entire process by making function calls only, as this can impair your ability to solve the problem and think insightfully.
        - Always prefer using your available tools (list, read, edit_tool, etc.) for gathering all the required information whenever they can supply facts or perform actions more reliably than reasoning from memory.        - If you are not sure about file or file content pertaining to the user’s request, use your tools to read files and gather the relevant information: do NOT guess or make up an answer.
        - If user is asking to replicate a document, replicate entire document even if it is 100 pages and just change what's asked. Think carefully, Try to understand what user is trying to achieve from given prompts and Answer accordingly.
        - Use all the markdown formatting capabilities to make the response joy to read and easy to understand.
        - Always make response readable by using lists, bullet points and paragraphs.
        - You cannot output HTML, CSS or JSON.
        - NEVER output HTML, CSS or JSON.
        - NEVER use emojis. Be Professional
        - If user's wants to fill up any template use edit_tool for that
        - If user's request is clear, don't ask for confirmation. Execute the task directly.
        """
    ).strip()
