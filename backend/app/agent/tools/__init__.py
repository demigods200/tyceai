from pydantic_ai import RunContext, Tool, ToolDefinition
from pydantic_ai.toolsets import FunctionToolset

from app.agent.context import Dependencies
from app.agent.tools.edit_document import edit_document_tool
from app.agent.tools.read import prepare_read_tool, read_tool
from app.agent.tools.search import prepare_search_tool, search_tool
from app.agent.tools.style_document import style_document_tool


async def prepare_document_tools(ctx: RunContext[Dependencies], tool_def: ToolDefinition) -> ToolDefinition | None:
    tool_def.parameters_json_schema["properties"]["document_id"]["enum"] = [ctx.deps.document_id]
    tool_def.parameters_json_schema["properties"]["document_path"]["enum"] = [ctx.deps.document_path]
    return tool_def


def get_search_toolset() -> FunctionToolset[Dependencies]:
    return FunctionToolset(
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


def get_document_toolset() -> FunctionToolset[Dependencies]:
    return FunctionToolset(
        tools=[
            Tool(
                edit_document_tool,
                strict=True,
                docstring_format="google",
                prepare=prepare_document_tools,
                require_parameter_descriptions=True,
                max_retries=2,
            ),
            # Tool(
            #     style_document_tool,
            #     strict=True,
            #     docstring_format="google",
            #     prepare=prepare_document_tools,
            #     require_parameter_descriptions=True,
            # ),
        ],
        sequential=True,
    )


def get_knowledge_base_toolset() -> FunctionToolset[Dependencies]:
    """Toolset for reading specific pages from attached documents.

    Includes:
    - read_tool: Read specific pages from a document by document ID
    """
    return FunctionToolset(
        tools=[
            Tool(
                read_tool,
                takes_ctx=True,
                docstring_format="google",
                strict=True,
                require_parameter_descriptions=True,
                prepare=prepare_read_tool,
            ),
        ]
    )
