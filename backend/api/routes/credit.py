from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, HTTPException
from sqlalchemy import func, select

from db.models import CreditGranted, CreditType, CreditUsed
from db.session import DatabaseSession
from utils.supabase import SupabaseUser

router = APIRouter(prefix="/credit", tags=["credit"], redirect_slashes=False)


@router.get("/granted/{user_id}")
async def get_credits_granted(
    user_id: str,
    credit_type: CreditType,
    current_user: SupabaseUser,
    session: DatabaseSession,
):
    if current_user.id != user_id:
        raise HTTPException(status_code=403, detail="Not authorized to access this resource")

    DAYS_IN_THE_PAST = 30
    X_days_ago = datetime.now(UTC) - timedelta(days=DAYS_IN_THE_PAST)
    query = (
        select(CreditGranted)
        .where(
            CreditGranted.user_id == user_id,
            CreditGranted.created_at >= X_days_ago,
            CreditGranted.credit_type == credit_type,
        )
        .order_by(CreditGranted.created_at.desc())
        .limit(1)
    )

    result = await session.scalar(query)
    credits_granted = result.amount if result else 0

    return {"credits_granted": credits_granted}


@router.get("/used/{user_id}")
async def get_credits_used(
    user_id: str,
    credit_type: CreditType,
    current_user: SupabaseUser,
    session: DatabaseSession,
):
    if current_user.id != user_id:
        raise HTTPException(status_code=403, detail="Not authorized to access this resource")

    DAYS_IN_THE_PAST = 30
    X_days_ago = datetime.now(UTC) - timedelta(days=DAYS_IN_THE_PAST)

    query = select(func.count(CreditUsed.id)).where(
        CreditUsed.user_id == user_id,
        CreditUsed.created_at >= X_days_ago,
        CreditUsed.status == "completed",
        CreditUsed.credit_type == credit_type,
    )

    result = await session.execute(query)
    credits_used = result.scalar() or 0

    return {"credits_used": credits_used}
