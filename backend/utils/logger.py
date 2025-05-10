import logging

from litellm.integrations.custom_logger import CustomLogger
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from db.models import TokenUsage, UsagePurpose

logger = logging.getLogger(__name__)


class TokenUsageLogger(CustomLogger):
    def __init__(self, session_maker: async_sessionmaker[AsyncSession]):
        super().__init__()
        self.session_maker = session_maker

    async def async_log_success_event(self, kwargs, response_obj, start_time, end_time):
        metadata = kwargs.get("litellm_params").get("metadata", {})
        credit_used_id = metadata.get("credit_used_id")
        user_id = metadata.get("user_id")
        purpose = metadata.get("purpose", UsagePurpose.assistant)

        if not credit_used_id or not user_id:
            logger.error(
                "credit_used_id or user_id not found in metadata for token usage logging. " f"Metadata: {metadata}"
            )
            return

        try:
            usage = response_obj.usage
            if usage:
                token_usage = TokenUsage(
                    credit_used_id=credit_used_id,
                    user_id=user_id,
                    purpose=purpose,
                    completion_api_id=response_obj.id,
                    prompt_tokens=usage.prompt_tokens,
                    completion_tokens=usage.completion_tokens,
                    total_tokens=usage.total_tokens,
                    cached_tokens=getattr(usage, "cached_tokens", 0),  # cached_tokens might not always be present
                )
                async with self.session_maker() as session:
                    session.add(token_usage)
                    await session.commit()
            else:
                logger.warning(f"No usage information in response_obj for credit_used_id: {credit_used_id}")
        except Exception as e:
            logger.error(f"Failed to log TokenUsage for credit_used_id: {credit_used_id}. Error: {e}", exc_info=True)
