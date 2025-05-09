from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, HTTPException
from sqlalchemy import func, select

from db.models import ChatRequest
from db.session import DatabaseSession
from utils.supabase import SupabaseUser

router = APIRouter(prefix="/chat-requests", tags=["chat-requests"], redirect_slashes=False)


@router.get("/{user_id}")
async def get_chat_requests(
    user_id: str,
    current_user: SupabaseUser,
    session: DatabaseSession,
):
    if current_user.id != user_id:
        raise HTTPException(status_code=403, detail="Not authorized to access this resource")

    DAYS_IN_THE_PAST = 30
    X_days_ago = datetime.now(UTC) - timedelta(days=DAYS_IN_THE_PAST)

    query = select(func.count(ChatRequest.id)).where(
        ChatRequest.user_id == user_id, ChatRequest.created_at >= X_days_ago, ChatRequest.status == "completed"
    )

    result = await session.execute(query)
    chat_requests = result.scalar() or 0

    return {"chat_requests": chat_requests}
