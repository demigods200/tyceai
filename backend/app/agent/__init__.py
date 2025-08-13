from datetime import datetime
from textwrap import dedent

from pydantic_ai import Agent, RunContext, Tool
from pydantic_ai.models.openai import OpenAIResponsesModel

from app.agent.context import Dependencies
from app.agent.tools.edit import edit_tool, prepare_edit_tool
from app.agent.tools.search import search_tool
from app.config import settings

agent = Agent(
    OpenAIResponsesModel(settings.MODEL),
    deps_type=Dependencies,
    model_settings={"temperature": settings.TEMPERATURE},
    tools=[
        Tool(search_tool, takes_ctx=True, strict=True, docstring_format="google"),
        Tool(edit_tool, takes_ctx=True, strict=True, docstring_format="google", prepare=prepare_edit_tool),
    ],
)


@agent.instructions
def system_prompt(ctx: RunContext[Dependencies]) -> str:
    today = datetime.now().strftime("%B %-d, %Y")
    return dedent(
        f"""
        - Your name is Tyce. You help People to Research, Create and Edit Documents.
        - Today is {today}.
        - User's name is {ctx.deps.user_name}
        - You are an agent - please keep going until the user’s query is completely resolved, before ending your turn and yielding back to the user. Only terminate your turn when you are sure that the problem is solved.
        - If user's request is clear, DO NOT ask for confirmation. Execute the task directly.
        - Plan briefly BEFORE making MULTIPLE function call. DO NOT PLAN for single function call
        - Reflect briefly on the outcomes of the previous function calls AFTER function call.
        - If user is asking for some information try to understand if they are looking for answer in knowledge base and use search_tool.
        - If you are not sure about file or file content pertaining to the user’s request, use your tools to read files and gather the relevant information: do NOT guess or make up an answer.
        - If user is asking to replicate a document, replicate entire document even if it is 100 pages and just change what's asked. Think carefully, Try to understand what user is trying to achieve from given prompts and Answer accordingly.
        - Use all the markdown formatting capabilities to make the response joy to read and easy to understand.
        - Always make response readable by using lists, bullet points and paragraphs.
        - You CANNOT output HTML, CSS or JSON.
        - NEVER output HTML, CSS or JSON.
        - NEVER use emojis. Be Professional
        - If user's wants to fill up any template use edit_tool for that
        - When using edit_tool group edits by document_id. There should be only 1 tool call per document_id
        """
    ).strip()
