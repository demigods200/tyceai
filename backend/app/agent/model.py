from pydantic_ai.models.anthropic import AnthropicModel, AnthropicModelSettings
from pydantic_ai.models.google import GoogleModel, GoogleModelSettings
from pydantic_ai.models.openai import OpenAIChatModel

from app.config import settings


def get_model(model_name: str):
    is_anthropic = model_name.startswith("claude-") or model_name.startswith("anthropic:")
    is_google = model_name.startswith("gemini")

    if is_anthropic:
        return AnthropicModel(model_name)
    elif is_google:
        return GoogleModel(model_name)
    else:
        return OpenAIChatModel(model_name)


def get_model_settings(model_name: str):
    is_anthropic = model_name.startswith("claude-") or model_name.startswith("anthropic:")
    is_google = model_name.startswith("gemini")

    if is_anthropic:
        beta_headers = ["fine-grained-tool-streaming-2025-05-14"]

        # Claude Sonnet 4.x long context requests (>200K tokens) require and extra header
        if "sonnet-4" in model_name:
            beta_headers.append("context-1m-2025-08-07")

        return AnthropicModelSettings(
            max_tokens=settings.MAX_TOKENS,
            parallel_tool_calls=False,
            temperature=settings.TEMPERATURE,
            anthropic_thinking={"type": "disabled"},
            anthropic_cache_instructions=True,
            anthropic_cache_tool_definitions="5m",  # 5m or 1h TTL options
            anthropic_cache_messages=True,
            extra_headers={"anthropic-beta": ",".join(beta_headers)},
        )
    elif is_google:
        return GoogleModelSettings(
            max_tokens=settings.MAX_TOKENS,
            parallel_tool_calls=False,
            temperature=settings.TEMPERATURE,
        )
    else:
        model_settings = {
            "max_tokens": settings.MAX_TOKENS,
            "parallel_tool_calls": False,
            "temperature": settings.TEMPERATURE,
            "openai_service_tier": settings.OPENAI_SERVICE_TIER,
            # this will trim the context to fit in window instead of throwing error
            # only supported responses api
            "openai_truncation": "auto",
        }
        if model_name.startswith("gpt-5.1"):
            model_settings["openai_reasoning_effort"] = settings.OPENAI_REASONING_EFFORT
            model_settings["openai_text_verbosity"] = settings.OPENAI_TEXT_VERBOSITY
        if settings.ENVIRONMENT == "local" and settings.SEED:
            model_settings["seed"] = settings.SEED
        return model_settings


def get_provider_name(model_name: str) -> str:
    """Extract provider name from model name for user-friendly error messages."""
    if model_name.startswith("claude-") or model_name.startswith("anthropic:"):
        return "Claude"
    elif model_name.startswith("gemini"):
        return "Gemini"
    else:
        return "OpenAI"
