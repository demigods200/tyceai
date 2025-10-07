from pydantic_ai.toolsets import FunctionToolset

from app.agent.toolsets.edit.edit_document import edit_document_tool
from app.agent.toolsets.edit.style_document import edit_style_tool

edit_toolset = FunctionToolset(
    tools=[edit_document_tool, edit_style_tool],
    strict=True,
    sequential=True,
    require_parameter_descriptions=True,
)
