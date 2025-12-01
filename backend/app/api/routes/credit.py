import logging
from datetime import datetime, timezone
from uuid import UUID

import stripe
from fastapi import APIRouter, HTTPException
from sqlalchemy import func, select

from app.db.models import CreditGranted, CreditStatus, CreditType, CreditUsed, User
from app.db.session import DatabaseSession
from app.utils.users import SupabaseUser

router = APIRouter(prefix="/credit", tags=["credit"], redirect_slashes=False)

logger = logging.getLogger(__name__)


@router.get("/summary/{user_id}")
async def get_credits_summary(
    user_id: UUID,
    credit_type: CreditType,
    current_user: SupabaseUser,
    session: DatabaseSession,
):
    if str(current_user.id) != str(user_id):
        raise HTTPException(status_code=403, detail="Not authorized to access this resource")

    # Fetch your own User model from the DB
    db_user = await session.get(User, user_id)
    if not db_user or not db_user.stripe_customer_id:
        raise HTTPException(status_code=404, detail="User not found or no Stripe customer ID.")

    # Use db_user.stripe_customer_id for Stripe API
    subscriptions = stripe.Subscription.list(customer=db_user.stripe_customer_id, status="active")
    if not subscriptions.data:
        raise HTTPException(status_code=402, detail="No active Stripe subscription found.")
    subscription = subscriptions.data[0]
    item = subscription["items"]["data"][0]
    period_start = datetime.fromtimestamp(item["current_period_start"], tz=timezone.utc)
    period_end = datetime.fromtimestamp(item["current_period_end"], tz=timezone.utc)

    # Sum all grants that overlap the current period
    granted_query = select(func.coalesce(func.sum(CreditGranted.amount), 0)).where(
        CreditGranted.user_id == user_id,
        CreditGranted.credit_type == credit_type,
        CreditGranted.period_start < period_end,
        CreditGranted.period_end > period_start,
    )
    granted_result = await session.execute(granted_query)
    credits_granted = granted_result.scalar() or 0

    # Count all used credits in the current period
    used_query = select(func.count(CreditUsed.id)).where(
        CreditUsed.user_id == user_id,
        CreditUsed.credit_type == credit_type,
        CreditUsed.created_at >= period_start,
        CreditUsed.created_at < period_end,
        CreditUsed.status == CreditStatus.completed,
    )
    used_result = await session.execute(used_query)
    credits_used = used_result.scalar() or 0

    return {
        "credits_granted": credits_granted,
        "credits_used": credits_used,
        "period_start": period_start,
        "period_end": period_end,
    }
