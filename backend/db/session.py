import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from typing import Annotated

from fastapi import Depends, HTTPException, status
from pgvector.psycopg import register_vector_async
from sqlalchemy import event, func, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from config import settings
from db.models import CreditGranted, CreditStatus, CreditType, CreditUsed, GrantType
from utils.supabase import SupabaseUser

engine = create_async_engine(
    settings.database_url,
    pool_size=settings.DB_POOL_SIZE,
    max_overflow=settings.DB_POOL_SIZE * 2,
    pool_pre_ping=True,
    echo=False,
)


# Register vector type with psycopg
@event.listens_for(engine.sync_engine, "connect")
def connect(dbapi_connection, connection_record):
    dbapi_connection.run_async(register_vector_async)


AsyncSessionLocal = async_sessionmaker(engine, expire_on_commit=False)


@asynccontextmanager
async def get_db_session():
    """
    Context manager for database sessions.
    Use this for scripts and manual transaction control.
    """
    session = AsyncSessionLocal()
    try:
        yield session
        await session.commit()
    except Exception:
        await session.rollback()
        raise
    finally:
        await session.close()


async def get_db():
    """
    FastAPI dependency for database sessions.
    Use this in FastAPI route dependencies.
    """
    async with get_db_session() as session:
        yield session


DatabaseSession = Annotated[AsyncSession, Depends(get_db)]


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
