from pydantic_ai.models.openai import OpenAIResponsesModelSettings

from app.config import settings

if settings.MODEL.startswith("gpt-5"):
    model_settings = OpenAIResponsesModelSettings(
        openai_reasoning_effort="low",
        openai_reasoning_summary="auto",
    )

else:
    model_settings = OpenAIResponsesModelSettings(
        temperature=settings.TEMPERATURE,
    )
