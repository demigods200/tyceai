from pydantic_ai import Tool
from pydantic_ai.toolsets import FunctionToolset

from app.agent.tools.edit import edit_tool, prepare_edit_tool
from app.agent.tools.search import prepare_search_tool, search_tool

edit_toolset = FunctionToolset(
    tools=[
        Tool(
            edit_tool,
            strict=True,
            docstring_format="google",
            require_parameter_descriptions=True,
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
            require_parameter_descriptions=True,
            prepare=prepare_search_tool,
        ),
    ]
)
