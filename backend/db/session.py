import uuid
from contextlib import asynccontextmanager
from typing import Annotated

from fastapi import Depends
from pgvector.psycopg import register_vector_async
from sqlalchemy import event
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from config import settings
from db.models import ChatRequest, RequestStatus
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


async def chat_request_logger(
    chat_id: str,
    current_user: SupabaseUser,
):
    # Before request: create ChatRequest
    async with AsyncSessionLocal() as session:
        chat_request = ChatRequest(user_id=current_user.id, chat_id=uuid.UUID(chat_id), status=RequestStatus.pending)
        session.add(chat_request)
        await session.commit()
        await session.refresh(chat_request)
        chat_request_id = chat_request.id

    try:
        yield chat_request_id
        # After request: mark as completed
        async with AsyncSessionLocal() as session:
            db_chat_request = await session.get(ChatRequest, chat_request_id)
            if db_chat_request:
                db_chat_request.status = RequestStatus.completed
                await session.commit()
    except Exception as e:
        # After request: mark as error
        async with AsyncSessionLocal() as session:
            db_chat_request = await session.get(ChatRequest, chat_request_id)
            if db_chat_request:
                db_chat_request.status = RequestStatus.error
                db_chat_request.error_message = str(e)
                await session.commit()
        raise  # re-raise so FastAPI handles the error as usual


ChatRequestLogger = Annotated[ChatRequest, Depends(chat_request_logger)]
