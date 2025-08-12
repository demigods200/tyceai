from pydantic_ai.models.openai import OpenAIResponsesModelSettings

from app.config import settings

if not settings.MODEL.startswith("gpt-5") and not settings.MODEL.startswith("gpt-5-chat"):
    model_settings = OpenAIResponsesModelSettings(
        temperature=settings.TEMPERATURE,
    )
else:
    model_settings = OpenAIResponsesModelSettings(
        openai_reasoning_effort="low",
        openai_reasoning_summary="auto",
    )
