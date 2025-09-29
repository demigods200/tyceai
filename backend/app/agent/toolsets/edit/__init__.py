from pydantic_ai.toolsets import FunctionToolset

from app.agent.toolsets.edit.generate_content import generate_content_tool
from app.agent.toolsets.edit.generate_styles import generate_style_tool

edit_toolset = FunctionToolset(tools=[generate_content_tool, generate_style_tool], sequential=True)
