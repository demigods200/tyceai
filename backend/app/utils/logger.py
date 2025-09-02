import logging
import uuid
from datetime import datetime, timezone
from typing import Annotated

import stripe
from fastapi import Depends, HTTPException, status
from litellm.integrations.custom_logger import CustomLogger
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.config import settings
from app.db.models import CreditGranted, CreditStatus, CreditType, CreditUsed, TokenUsage, UsagePurpose
from app.db.session import AsyncSessionLocal
from app.utils.users import DBUser

logger = logging.getLogger(__name__)

stripe.api_key = settings.STRIPE_SECRET_KEY
stripe.api_version = settings.STRIPE_API_VERSION


# TODO delete it!
class TokenUsageLogger(CustomLogger):
    def __init__(self, session_maker: async_sessionmaker[AsyncSession]):
        super().__init__()
        self.session_maker = session_maker

    # TODO: implement token usage if the chat request fails, right now it only records on success

    async def async_log_success_event(self, kwargs, response_obj, start_time, end_time):
        metadata = kwargs.get("litellm_params", {}).get("metadata", {})
        credit_used_id = metadata.get("credit_used_id")
        user_id = metadata.get("user_id")
        purpose = metadata.get("purpose", UsagePurpose.assistant)

        if not credit_used_id or not user_id:
            logger.error(
                "credit_used_id or user_id not found in metadata for token usage logging. credit_used_id: "
                f"{credit_used_id}, user_id: {user_id}, "
                f"Metadata: {metadata}"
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
    current_user: DBUser,
):
    async with AsyncSessionLocal() as session:
        # 1. Fetch current subscription's start and end dates
        subscriptions = stripe.Subscription.list(customer=current_user.stripe_customer_id, status="active")
        if not subscriptions.data:
            # Handle no active subscription (maybe fallback to free plan logic)
            raise HTTPException(status_code=402, detail="No active subscription found.")
        if len(subscriptions.data) > 1:
            logger.error(f"Error, there should be only one active subscription for user {current_user.id}.")

        subscription = subscriptions.data[0]
        item = subscription["items"]["data"][0]
        period_start = datetime.fromtimestamp(item["current_period_start"], tz=timezone.utc)
        period_end = datetime.fromtimestamp(item["current_period_end"], tz=timezone.utc)

        # 2. Get total credits granted in current subscription period
        credit_grant_stmt = select(func.coalesce(func.sum(CreditGranted.amount), 0)).where(
            CreditGranted.user_id == current_user.id,
            CreditGranted.credit_type == CreditType.chat,
            CreditGranted.period_start < period_end,
            CreditGranted.period_end > period_start,
        )
        total_credits_granted = await session.scalar(credit_grant_stmt)

        if total_credits_granted <= 0:
            logger.error(f"Error, there should be a credit grant for user {current_user.id}.")
            raise HTTPException(
                status_code=status.HTTP_402_PAYMENT_REQUIRED,
                detail="There are no credits available. Please upgrade your plan to get more credits.",
            )

        # 3. Get total credits used in current subscription period
        credits_used_stmt = select(func.count(CreditUsed.id)).where(
            CreditUsed.user_id == current_user.id,
            CreditUsed.credit_type == CreditType.chat,
            CreditUsed.created_at >= period_start,
            CreditUsed.created_at < period_end,
            CreditUsed.status == CreditStatus.completed,
        )
        total_credits_used = await session.scalar(credits_used_stmt)

        # 4. Check if user has enough credits
        if total_credits_used >= total_credits_granted:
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
