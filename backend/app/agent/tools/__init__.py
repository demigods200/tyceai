from pydantic_ai import Tool
from pydantic_ai.toolsets import FunctionToolset

from app.agent.tools.search import prepare_search_tool, search_tool


def is_openai_model(model_name: str) -> bool:
    return model_name.startswith("gpt-") or model_name.startswith("openai:")


def get_search_toolset(model_name: str) -> FunctionToolset:
    return FunctionToolset(
        tools=[
            Tool(
                search_tool,
                takes_ctx=True,
                # strict=True is OpenAI-specific (Structured Outputs) and not supported with Claude/Gemini
                strict=is_openai_model(model_name),
                docstring_format="google",
                require_parameter_descriptions=True,
                prepare=prepare_search_tool,
            ),
        ]
    )
