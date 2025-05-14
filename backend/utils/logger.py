import logging
import uuid
from datetime import datetime, timedelta, timezone
from typing import Annotated

from fastapi import Depends, HTTPException, status
from litellm.integrations.custom_logger import CustomLogger
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from db.models import CreditGranted, CreditStatus, CreditType, CreditUsed, GrantType, TokenUsage, UsagePurpose
from db.session import AsyncSessionLocal
from utils.users import SupabaseUser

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


async def credit_used_logger(
    chat_id: str,
    current_user: SupabaseUser,
):
    thirty_days_ago = datetime.now(timezone.utc) - timedelta(days=30)

    async with AsyncSessionLocal() as session:
        # 1. Get or create credit grant within last 30 days
        credit_grant_stmt = select(CreditGranted).where(
            CreditGranted.user_id == current_user.id,
            CreditGranted.credit_type == CreditType.chat,
            CreditGranted.created_at >= thirty_days_ago,
        )
        credit_grant = await session.scalar(credit_grant_stmt)

        if not credit_grant:
            # TODO: Temporary solution because user can do chat request days after sign up
            # in which case the credit grant will be "out of sync" with sign up date

            # Create new free credit grant of 100 credits
            credit_grant = CreditGranted(
                user_id=current_user.id, amount=100, grant_type=GrantType.free, credit_type=CreditType.chat
            )
            session.add(credit_grant)
            await session.commit()
            await session.refresh(credit_grant)

        # 2. Get total credits used in last 30 days
        credits_used_stmt = select(func.count(CreditUsed.id)).where(
            CreditUsed.user_id == current_user.id,
            CreditUsed.credit_type == CreditType.chat,
            CreditUsed.created_at >= thirty_days_ago,
            CreditUsed.status == CreditStatus.completed,
        )
        total_credits_used = await session.scalar(credits_used_stmt)

        # 3. Check if user has enough credits
        if total_credits_used >= credit_grant.amount:
            raise HTTPException(
                status_code=status.HTTP_402_PAYMENT_REQUIRED,
                detail="You have used all your available credits for this month. Please upgrade your plan to get more credits.",
            )

        # 4. Create new credit record
        credit_used = CreditUsed(
            user_id=current_user.id,
            chat_id=uuid.UUID(chat_id),
            status=CreditStatus.pending,
            credit_type=CreditType.chat,
        )
        session.add(credit_used)
        await session.commit()
        await session.refresh(credit_used)
        credit_used_id = credit_used.id

    try:
        yield credit_used_id
        # After request: mark as completed
        async with AsyncSessionLocal() as session:
            db_credit_used = await session.get(CreditUsed, credit_used_id)
            if db_credit_used:
                db_credit_used.status = CreditStatus.completed
                await session.commit()
    except Exception as e:
        # After request: mark as error
        async with AsyncSessionLocal() as session:
            db_credit_used = await session.get(CreditUsed, credit_used_id)
            if db_credit_used:
                db_credit_used.status = CreditStatus.error
                db_credit_used.error_message = str(e)
                await session.commit()
        raise  # re-raise so FastAPI handles the error as usual


CreditUsedLogger = Annotated[CreditUsed, Depends(credit_used_logger)]
