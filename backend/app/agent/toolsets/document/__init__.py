from pydantic_ai import RunContext, Tool, ToolDefinition
from pydantic_ai.toolsets import FunctionToolset

from app.agent.context import Dependencies
from app.agent.toolsets.document.edit_document import edit_document_tool
from app.agent.toolsets.document.edit_document_v2 import edit_document_tool_v2
from app.agent.toolsets.document.style_document import style_document_tool


async def prepare_document_tools(ctx: RunContext[Dependencies], tool_def: ToolDefinition) -> ToolDefinition | None:
    tool_def.parameters_json_schema["properties"]["document_id"]["enum"] = [ctx.deps.document_id]
    tool_def.parameters_json_schema["properties"]["document_path"]["enum"] = [ctx.deps.document_path]
    return tool_def


document_toolset = FunctionToolset(
    tools=[
        Tool(
            edit_document_tool,
            strict=True,
            docstring_format="google",
            prepare=prepare_document_tools,
            require_parameter_descriptions=True,
            max_retries=2,
        ),
    ],
    sequential=True,
)

document_toolset_v2 = FunctionToolset(
    tools=[
        Tool(
            edit_document_tool_v2,
            strict=True,
            docstring_format="google",
            prepare=prepare_document_tools,
            require_parameter_descriptions=True,
        ),
        Tool(
            style_document_tool,
            strict=True,
            docstring_format="google",
            prepare=prepare_document_tools,
            require_parameter_descriptions=True,
        ),
    ],
    sequential=True,
)
