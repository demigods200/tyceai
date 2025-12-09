from pydantic_ai import RunContext, Tool, ToolDefinition
from pydantic_ai.toolsets import FunctionToolset

from app.agent.context import Dependencies
from app.agent.toolsets.document.edit_document import edit_document_tool
from app.agent.toolsets.document.style_document import style_document_tool


async def prepare_document_tools(ctx: RunContext[Dependencies], tool_def: ToolDefinition) -> ToolDefinition | None:
    tool_def.parameters_json_schema["properties"]["document_id"]["enum"] = [ctx.deps.document_id]
    tool_def.parameters_json_schema["properties"]["document_path"]["enum"] = [ctx.deps.document_path]
    return tool_def


def is_openai_model(model_name: str) -> bool:
    return model_name.startswith("gpt-") or model_name.startswith("openai:")


def get_document_toolset(model_name: str) -> FunctionToolset:
    return FunctionToolset(
        tools=[
            Tool(
                edit_document_tool,
                # strict=True is OpenAI-specific (Structured Outputs) and not supported with Claude/Gemini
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
