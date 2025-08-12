from pydantic_ai import Tool
from pydantic_ai.toolsets import FunctionToolset

from app.agent.tools.edit import edit_tool
from app.agent.tools.list import list_tool
from app.agent.tools.read import read_tool
from app.agent.tools.search import search_tool

edit_toolset = FunctionToolset(
    tools=[
        Tool(edit_tool, takes_ctx=True, strict=True, docstring_format="google"),
    ]
)

search_toolset = FunctionToolset(
    tools=[
        Tool(search_tool, takes_ctx=True, strict=True, docstring_format="google", require_parameter_descriptions=True),
        Tool(read_tool, takes_ctx=True, strict=True, docstring_format="google", require_parameter_descriptions=True),
        Tool(list_tool, takes_ctx=True, strict=True, docstring_format="google", require_parameter_descriptions=True),
    ]
)
