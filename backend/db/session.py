from contextlib import asynccontextmanager
from typing import Annotated

from fastapi import Depends
from pgvector.psycopg import register_vector_async
from sqlalchemy import event
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from config import settings

POOL_RECYCLE_SECONDS = 300  # not sure if this helps with /chat/send connection issues

engine = create_async_engine(
    settings.database_url,
    pool_size=settings.DB_POOL_SIZE,
    max_overflow=settings.DB_POOL_SIZE * 2,
    pool_pre_ping=True,
    pool_recycle=POOL_RECYCLE_SECONDS,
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
