from pydantic_ai.models.anthropic import AnthropicModel, AnthropicModelSettings
from pydantic_ai.models.google import GoogleModel, GoogleModelSettings
from pydantic_ai.models.openai import OpenAIResponsesModel, OpenAIResponsesModelSettings

from app.config import settings


def get_model(model_name: str):
    # Determine if we're using Anthropic or OpenAI model
    is_anthropic = model_name.startswith("claude-") or model_name.startswith("anthropic:")
    is_google = model_name.startswith("google-gla:")

    if is_anthropic:
        return AnthropicModel(model_name)
    elif is_google:
        return GoogleModel(model_name)
    else:
        return OpenAIResponsesModel(model_name)


def get_model_settings(model_name: str):
    # Determine if we're using Anthropic or OpenAI model
    is_anthropic = model_name.startswith("claude-") or model_name.startswith("anthropic:")
    is_google = model_name.startswith("google-gla:")

    if is_anthropic:
        return AnthropicModelSettings(
            parallel_tool_calls=False,
            temperature=settings.TEMPERATURE,
            anthropic_cache_instructions=True,
            anthropic_cache_tool_definitions="5m",  # 5m or 1h TTL options
            anthropic_cache_messages=True,
        )
    elif is_google:
        return GoogleModelSettings(
            parallel_tool_calls=False,
            temperature=settings.TEMPERATURE,
        )
    else:
        model_settings = OpenAIResponsesModelSettings(
            parallel_tool_calls=False,
            temperature=settings.TEMPERATURE,
            openai_service_tier=settings.OPENAI_SERVICE_TIER,
            # this will trim the context to fit in window instead of throwing error
            openai_truncation="auto",
        )
        if settings.MODEL.startswith("gpt-5.1"):
            model_settings["openai_reasoning_effort"] = settings.OPENAI_REASONING_EFFORT
            model_settings["openai_text_verbosity"] = settings.OPENAI_TEXT_VERBOSITY
        if settings.ENVIRONMENT == "local" and settings.SEED:
            model_settings["seed"] = settings.SEED
        return model_settings
