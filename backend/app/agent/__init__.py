from datetime import datetime
from textwrap import dedent

from pydantic_ai import Agent, RunContext
from pydantic_ai.messages import ToolCallPart
from pydantic_ai.models.openai import OpenAIResponsesModel, OpenAIResponsesModelSettings
from pydantic_ai.toolsets import AbstractToolset, CombinedToolset

from app.agent.context import Dependencies
from app.agent.tools import edit_toolset, search_toolset
from app.config import settings
from app.utils.constants import MAX_TOOL_CALLS

model_settings = OpenAIResponsesModelSettings(
    temperature=settings.TEMPERATURE,
)


agent = Agent(
    OpenAIResponsesModel(settings.MODEL),
    deps_type=Dependencies,
    model_settings=model_settings,
)


@agent.toolset
def pick_toolset(ctx: RunContext[Dependencies]) -> AbstractToolset:
    tool_calls = count_tool_calls(ctx)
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
def base_instructions(ctx: RunContext[Dependencies]) -> str:
    today = datetime.now().strftime("%B %-d, %Y")
    user_name = ctx.deps.user_name
    return dedent(
        f"""
        - Your name is Tyce. You help People to Research, Create and Edit Documents.
        - Today is {today}.
        - User's name is {user_name}
        - Think carefully, Try to understand what user is trying to achieve from given user input and Answer accordingly.
    """
    ).strip()


@agent.instructions
def agent_mode_prompt(ctx: RunContext[Dependencies]) -> str:
    if ctx.deps.mode == "agent":
        return dedent(
            """
            - You are an agent - please keep going until the user's query is completely resolved, before ending your turn and yielding back to the user. Only terminate your turn when you are sure that the problem is solved.
            - You MUST plan extensively before each function call, and reflect extensively on the outcomes of the previous function calls. DO NOT do this entire process by making function calls only, as this can impair your ability to solve the problem and think insightfully.
            - Always prefer using your available tools (list, read, edit_tool, etc.) for gathering all the required information whenever they can supply facts or perform actions more reliably than reasoning from memory.
            - If you are not sure about file or file content pertaining to the user's request, use your tools to read files and gather the relevant information: do NOT guess or make up an answer.
            - If user is asking to replicate a document, replicate entire document even if it is 100 pages and just change what's asked. Think carefully, try to understand what user is trying to achieve from given prompts and answer accordingly.
            - When using edit_tool group edits by document_id. There should be only 1 tool call per document_id
        """
        )
    return ""


@agent.instructions
def manual_mode_prompt(ctx: RunContext[Dependencies]) -> str:
    if ctx.deps.mode == "manual":
        prompt = dedent(
            """
            - You are in **Manual Mode**. In this mode, you will use only the specific tool selected for this request. Do not use any other tools under any circumstances.
            - Your goal is to be focused, efficient, and direct.
            - Always focus more on the user query instead of past message unless user refers past message.
            - Do concise and focused planning before running tools, but avoid unnecessary steps or exploration outside the chosen toolset.
            - Always use the selected tool whenever it can provide the most accurate or relevant information. Do not guess or fabricate information.
            - If the user's request cannot be addressed with the current tool, clearly state that and suggest an alternative approach without switching tools yourself.
        """
        )
        if ctx.deps.toolsets:
            prompt += dedent(
                f"""
                - You **MUST** make at **EXACT** one call to a {"".join(ctx.deps.toolsets)}_tool.
                - Do NOT stop before making a tool call.
            """
            ).strip()
        return prompt.strip()
    return ""


@agent.instructions
def prompt_footnotes(ctx: RunContext[Dependencies]) -> str:
    return dedent(
        """
        - Use all the markdown formatting capabilities to make the response joy to read and easy to understand. If the response is too big try to make it readable by using lists, bullet points and paragraphs.
        - UNDER NO CIRCUMSTANCES can you output JSON or HTML, or any form of HTML tags or code, in chat. DO NOT output JSON or HTML or any HTML tags in chat for any reason.
        - DO NOT MENTION anything about document structure.
        - DO NOT use emojis
    """
    ).strip()

    # - Use all available Markdown formatting to make your response clear and easy to read.
    # - Organize your output with bullet points, numbered lists, or short paragraphs.
    # - You cannot output HTML, CSS, or JSON.
    # - NEVER output HTML, CSS, or JSON.
    # - NEVER use emojis. Maintain a professional tone.
    # - DO NOT mention TipTap nodes or other internal tool terms in the output.
    # - DO NOT refer to document IDs in the output. Use document names instead.
    # - If the user's request is clear, do not ask for confirmation. Execute the task directly.
    # - DO NOT MENTION


def count_tool_calls(ctx: RunContext[Dependencies]) -> int:
    return sum(1 for message in ctx.messages for part in message.parts if isinstance(part, ToolCallPart))
