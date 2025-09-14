from contextlib import asynccontextmanager
from typing import Annotated

from fastapi import Depends
from pgvector.psycopg import register_vector_async
from sqlalchemy import event
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.pool import AsyncAdaptedQueuePool, NullPool, StaticPool

from app.config import settings

# max_db_connections = (pool_size + max_overflow) * num_backend_containers
pool_size = max(
    settings.MIN_POOL_SIZE,
    min(
        settings.MAX_POOL_SIZE,
        int(settings.MAX_DB_CONNECTIONS / settings.NUM_BACKEND_CONTAINERS) - settings.MAX_OVERFLOW,
    ),
)

_poolclass = None
if settings.POOL_CLASS == "null":
    _poolclass = NullPool
elif settings.POOL_CLASS == "static":
    _poolclass = StaticPool
else:
    _poolclass = AsyncAdaptedQueuePool

engine = create_async_engine(
    settings.database_url,
    isolation_level=settings.ISOLATION_LEVEL,
    pool_size=pool_size,
    max_overflow=settings.MAX_OVERFLOW,
    pool_pre_ping=settings.POOL_PRE_PING,
    pool_timeout=settings.POOL_TIMEOUT,
    pool_recycle=settings.POOL_RECYCLE,
    poolclass=_poolclass,
    echo=settings.SQL_ECHO,
    echo_pool=settings.SQL_POOL_ECHO,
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
