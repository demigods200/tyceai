from contextlib import asynccontextmanager
from typing import Annotated

from fastapi import Depends
from pgvector.psycopg import register_vector_async
from sqlalchemy import event
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.config import settings

# max_db_connections = (pool_size + max_overflow) * num_backend_containers
pool_size = max(
    settings.MIN_POOL_SIZE,
    min(
        settings.MAX_POOL_SIZE,
        int(settings.MAX_DB_CONNECTIONS / settings.NUM_BACKEND_CONTAINERS) - settings.MAX_OVERFLOW,
    ),
)
engine = create_async_engine(
    settings.database_url,
    pool_size=pool_size,
    max_overflow=settings.MAX_OVERFLOW,
    pool_pre_ping=True,
    echo=False,
)


# Register vector type with psycopg
@event.listens_for(engine.sync_engine, "connect")
def connect(dbapi_connection, connection_record):
    async def _register(conn):
        # Run registration without leaving an open transaction
        before = conn.autocommit
        try:
            if not before:
                await conn.set_autocommit(True)
            await register_vector_async(conn)
        finally:
            # Restore previous autocommit setting
            try:
                await conn.set_autocommit(before)
            except Exception:
                pass

    dbapi_connection.run_async(_register)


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
