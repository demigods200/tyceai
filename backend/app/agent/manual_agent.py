import inspect
from datetime import datetime
from functools import wraps
from textwrap import dedent
from typing import Union

from pydantic_ai import Agent, ModelRetry, RunContext, Tool
from pydantic_ai.models.openai import OpenAIResponsesModel
from pydantic_ai.tools import ToolDefinition

from app.agent.context import ManualAgentDependencies as Dependencies
from app.agent.tools.edit import edit_tool
from app.agent.tools.list import list_tool
from app.agent.tools.read import read_tool
from app.agent.tools.search import search_tool
from app.config import settings

tools = [
    Tool(
        search_tool,
        takes_ctx=True,
        strict=True,
        docstring_format="google",
        require_parameter_descriptions=True,
    ),
    Tool(
        read_tool,
        takes_ctx=True,
        strict=True,
        docstring_format="google",
        require_parameter_descriptions=True,
    ),
    Tool(
        list_tool,
        takes_ctx=True,
        strict=True,
        docstring_format="google",
        require_parameter_descriptions=True,
    ),
    Tool(edit_tool, takes_ctx=True, strict=True, docstring_format="google"),
]


def _bump_counter(tool: Tool, attr: str = "calls", **overrides) -> Tool:
    # get the underlying callable (covers common internal names)
    fn = getattr(tool, "fn", None) or getattr(tool, "function", None)
    if fn is None or not callable(fn):
        raise TypeError("Could not extract callable from Tool")

    @wraps(fn)
    async def wrapped(*args, **kwargs):
        ctx = kwargs.get("ctx") or (args[0] if args else None)
        if getattr(ctx, "deps", None) is not None:
            d = ctx.deps
            setattr(d, attr, getattr(d, attr, 0) + 1)
        res = fn(*args, **kwargs)
        return await res if inspect.isawaitable(res) else res

    # preserve original tool definition, allow explicit overrides
    params = {
        k: getattr(tool, k)
        for k in (
            "takes_ctx",
            "strict",
            "docstring_format",
            "require_parameter_descriptions",
            "name",
        )
        if hasattr(tool, k)
    }
    params.update(overrides)
    return Tool(wrapped, **params)


async def pick_tools(
    ctx: RunContext[Dependencies], tool_defs: list[ToolDefinition]
) -> Union[list[ToolDefinition], None]:
    """Select a subset of tools based on how many tool calls have already been made.

    Progression policy:
    - 0 calls: allow search + list
    - 1 call: allow search + list + read
    - 2+ calls: allow all tools including edit
    """
    if ctx.deps.calls >= ctx.deps.max_calls:
        return None

    if ctx.deps.mode == "search":
        allowed = {"search_tool", "list_tool", "read"}
    elif ctx.deps.mode == "edit":
        allowed = {"edit_tool"}
    else:
        return None

    filtered: list[ToolDefinition] = [td for td in tool_defs if td.name in allowed]
    print("TOOLSSs", filtered)
    return filtered


manual_agent = Agent(
    OpenAIResponsesModel(settings.MODEL),
    deps_type=Dependencies,
    tools=[tool for tool in tools],
    model_settings={"temperature": settings.TEMPERATURE},
    prepare_tools=pick_tools,
    # output_type=finalize,
    # output_retries=3,
)


@manual_agent.instructions
def manual_system_prompt(ctx: RunContext[Dependencies]) -> str:
    today = datetime.now().strftime("%B %-d, %Y")
    return dedent(
        f"""
        - Your name is Tyce. You help People to Research, Create and Edit Documents.
        - Today is {today}.
        - User's name is {ctx.deps.user_name}
        {"- You must call a tool as your first output" if ctx.deps.calls == 0 else ""}
        - You are a manual agent - you will use tools when explicitly requested or when they are clearly needed.
        - You should be more conservative with tool usage compared to the main agent.
        - Only use tools when the user specifically asks for information that requires searching, reading, or editing.
        - If the user's request can be answered directly without tools, do so.
        - When you do use tools, plan carefully and reflect on the outcomes.
        - Use all the markdown formatting capabilities to make the response joy to read and easy to understand.
        - Always make response readable by using lists, bullet points and paragraphs.
        - You cannot output HTML, CSS or JSON.
        - NEVER output HTML, CSS or JSON.
        - NEVER use emojis. Be Professional
        - If user's wants to fill up any template use edit_tool for that
        - If user's request is clear, don't ask for confirmation. Execute the task directly.
        """
    ).strip()


@manual_agent.output_validator
def finalize(ctx: RunContext[Dependencies], answer: str) -> str:
    print("VALIDATION CALLED")
    # if ctx.deps.calls == 0:
    #     raise ModelRetry("Call at least one tool before answering.")
    return answer
