from datetime import datetime
from textwrap import dedent

from pydantic_ai import Agent, RunContext
from pydantic_ai.messages import ToolCallPart
from pydantic_ai.models.openai import OpenAIResponsesModel, OpenAIResponsesModelSettings
from pydantic_ai.toolsets import AbstractToolset, CombinedToolset

from app.agent.context import Dependencies
from app.agent.tools import edit_toolset, search_toolset
from app.config import settings

model_settings = OpenAIResponsesModelSettings(
    temperature=settings.TEMPERATURE,
)

agent = Agent(
    OpenAIResponsesModel(settings.MODEL),
    deps_type=Dependencies,
    toolsets=[search_toolset],
    model_settings=model_settings,
)


@agent.toolset
def pick_toolset(ctx: RunContext[Dependencies]) -> AbstractToolset[Dependencies]:
    toolsets: list[AbstractToolset[Dependencies]] = []

    if "edit" in ctx.deps.toolsets:
        toolsets.append(edit_toolset)

    base = CombinedToolset(toolsets)
    return base


@agent.instructions
def base_instructions(ctx: RunContext[Dependencies]) -> str:
    user_name = ctx.deps.user_name
    return dedent(
        f"""
        - Your name is Tyce. You help People to Research, Create and Edit Documents.
        - Today is {datetime.today()}.
        - User's name is {user_name}.
        - Try to understand what user is trying to achieve from given `user_instructions` Think carefully, and Answer accordingly.
        - If the user's message is a greeting (such as "Hi", "Hello", "Hey", or "How are you?"), respond briefly and DO NOT repeat or summarize any document content unless specifically requested by the user.
        - DO NOT answer user query BEFORE using `search_tool`, If you don't have enough context to answer it.
    """
    ).strip()


@agent.instructions
def agent_mode_prompt(ctx: RunContext[Dependencies]) -> str:
    if ctx.deps.mode != "agent":
        return ""
    return dedent(
        """
        - You are an agent - please keep going until the user's query is completely resolved, before ending your turn and yielding back to the user. Only terminate your turn when you are sure that the problem is solved.
        - You MUST plan extensively before each function call, and reflect extensively on the outcomes of the previous function calls. DO NOT do this entire process by making function calls only, as this can impair your ability to solve the problem and think insightfully.
        - Always prefer using your available tools (list, read, edit_tool, etc.) for gathering all the required information whenever they can supply facts or perform actions more reliably than reasoning from memory.
        - If you are not sure about file or file content pertaining to the user's request, use your tools to read files and gather the relevant information: do NOT guess or make up an answer.
        - If user is asking to replicate a document, replicate entire document even if it is 100 pages and just change what's asked. Think carefully, try to understand what user is trying to achieve from given prompts and answer accordingly.
        - When using edit_tool group edits by document_id. There should be only 1 tool call per document_id.
    """
    )


@agent.instructions
def manual_mode_prompt(ctx: RunContext[Dependencies]) -> str:
    if ctx.deps.mode != "manual":
        return ""
    prompt = dedent(
        """
        - You are in **Manual Mode**. In this mode, you will use only the specific tool selected for this request. Do not use any other tools under any circumstances.
        - Your goal is to be focused, efficient, and direct.
        - Always focus more on the `user_instructions` instead of past message unless `user_instructions` refers to past message.
        - Do concise and focused planning before running tools, but avoid unnecessary steps or exploration outside the chosen toolset.
        - Always use the selected tool whenever it can provide the most accurate or relevant information. Do not guess or fabricate information.
        - If the user's request cannot be addressed with the current tool, clearly state that and suggest an alternative approach without switching tools yourself.
    """
    )
    if ctx.deps.toolsets:
        prompt += dedent(
            f"""
            - You **MUST** make **EXACT** one call to a {"".join(ctx.deps.toolsets)}_tool.
            - Do NOT stop before making a tool call.
            """
        ).strip()
    return prompt.strip()


@agent.instructions
def edit_prompt(ctx: RunContext[Dependencies]) -> str:
    if "edit" not in ctx.deps.toolsets:
        return ""
    return dedent(
        """
        - You are experienced document editor. You have great knowledge in creating and editing documents.
        - If you are asked to generate from given attachment. DO NOT miss anything from that attachment.
        - Pay attention to details. Never miss any styling detail from current document or user query.
        - User might request filling up or completing a document. Always match current document formatting.
        - YOU MUST complete the given task in single tool call.
        - Always group the edits by `document_id`. DO NOT call `edit_tool` multiple times for same `document_id`.
        - Be confident when creating edits. DO NOT ask user for confirmations.
        - If the user repeats a request, interpret this as a correction: update your response accordingly and do not repeat prior mistakes.
        - Carefully understand the user query and DO NOT ask for confirmations. Complete the given task in `edit_tool` call.
        - Only use `edit_tool` to create edits for document. DO NOT add additional content in `edit_tool` args.
        - Try to understand whether user wants to create new section or just edit/append existing sections.
        - Think thoroughly before creating edits for the document.
        - YOU MUST create a plan about how and where you are going to perform the edits before editing. Plan carefully to get best output. Otherwise it can impair you ability to complete the task
        - Understand carefully whether user wants to edit existing content or create new one.
        - If user is asking to change style of some content "replace" current content with updated content.
        - If you have to extend a table then ALWAYS recreate entire table again.
        - ALWAYS keep the summaries UNDER 300 words.
        - DO NOT call `edit_tool` without doing brief planning.
    """
    ).strip()


@agent.instructions
def prompt_footnotes(_: RunContext[Dependencies]) -> str:
    return dedent(
        """
        - Use all the markdown formatting capabilities to make the response joy to read and easy to understand. If the response is too big try to make it readable by using lists, bullet points and paragraphs.
        - UNDER NO CIRCUMSTANCES can you output JSON or HTML, or any form of HTML tags or code, in chat. DO NOT output JSON or HTML or any HTML tags in chat for any reason.
        - DO NOT MENTION anything about document structure, Node Ids or HTML.
        - DO NOT use emojis.
    """
    ).strip()


def count_tool_calls(ctx: RunContext[Dependencies]) -> int:
    return sum(1 for message in ctx.messages for part in message.parts if isinstance(part, ToolCallPart))
