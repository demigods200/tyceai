from pydantic_ai import RunContext, Tool, ToolDefinition
from pydantic_ai.toolsets import FunctionToolset

from app.agent.context import Dependencies
from app.agent.tools.edit_document import edit_document_tool
from app.agent.tools.list import list_tool
from app.agent.tools.read import read_tool
from app.agent.tools.search import prepare_search_tool, search_tool
from app.agent.tools.style_document import style_document_tool


def is_openai_model(model_name: str) -> bool:
    return model_name.startswith("gpt-") or model_name.startswith("openai:")


async def prepare_document_tools(ctx: RunContext[Dependencies], tool_def: ToolDefinition) -> ToolDefinition | None:
    tool_def.parameters_json_schema["properties"]["document_id"]["enum"] = [ctx.deps.document_id]
    tool_def.parameters_json_schema["properties"]["document_path"]["enum"] = [ctx.deps.document_path]
    return tool_def


def get_search_toolset(model_name: str) -> FunctionToolset[Dependencies]:
    return FunctionToolset(
        tools=[
            Tool(
                search_tool,
                takes_ctx=True,
                # strict=True is OpenAI-specific (Structured Outputs) are not supported with Claude/Gemini
                strict=is_openai_model(model_name),
                docstring_format="google",
                require_parameter_descriptions=True,
                prepare=prepare_search_tool,
            ),
        ]
    )


def get_document_toolset(model_name: str) -> FunctionToolset[Dependencies]:
    return FunctionToolset(
        tools=[
            Tool(
                edit_document_tool,
                # strict=True is OpenAI-specific (Structured Outputs) are not supported with Claude/Gemini
                strict=is_openai_model(model_name),
                docstring_format="google",
                prepare=prepare_document_tools,
                require_parameter_descriptions=True,
                max_retries=2,
            ),
            # Tool(
            #     style_document_tool,
            #     strict=is_openai_model(model_name),
            #     docstring_format="google",
            #     prepare=prepare_document_tools,
            #     require_parameter_descriptions=True,
            # ),
        ],
        sequential=True,
    )


def get_knowledge_base_toolset(model_name: str) -> FunctionToolset[Dependencies]:
    """Toolset for browsing and reading documents from the knowledge base.

    Includes:
    - list_tool: Browse and enumerate files/folders to discover document IDs
    - read_tool: Read specific pages or entire documents by document ID
    """
    return FunctionToolset(
        tools=[
            Tool(
                list_tool,
                takes_ctx=True,
                docstring_format="google",
                strict=is_openai_model(model_name),
                require_parameter_descriptions=True,
            ),
            Tool(
                read_tool,
                takes_ctx=True,
                docstring_format="google",
                strict=is_openai_model(model_name),
                require_parameter_descriptions=True,
            ),
        ]
    )
