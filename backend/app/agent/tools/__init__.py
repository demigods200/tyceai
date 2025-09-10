from pydantic_ai import Tool
from pydantic_ai.toolsets import FunctionToolset

from app.agent.prompts.edit import EDIT_TOOL_PROMPT
from app.agent.tools.edit import edit_tool, prepare_edit_tool
from app.agent.tools.search import prepare_search_tool, search_tool

edit_toolset = FunctionToolset(
    tools=[
        Tool(
            edit_tool,
            description=EDIT_TOOL_PROMPT,
            strict=True,
            docstring_format="google",
            prepare=prepare_edit_tool,
        ),
    ]
)

search_toolset = FunctionToolset(
    tools=[
        Tool(
            search_tool,
            takes_ctx=True,
            strict=True,
            docstring_format="google",
            prepare=prepare_search_tool,
        ),
    ]
)
