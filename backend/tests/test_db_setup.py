import sys
from pathlib import Path

# Add the backend directory to Python path
sys.path.append(str(Path(__file__).parent.parent))

import asyncio
import logging

import pytest
from sqlalchemy import text

from app.db.session import get_db_session

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


@pytest.mark.asyncio
async def test_connection():
    try:
        async with get_db_session() as session:
            # Test basic connection
            result = await session.execute(text("SELECT 1"))
            logger.info("Database connection successful!")

            # Test vector extension
            result = await session.execute(text("SELECT * FROM pg_extension WHERE extname = 'vector'"))
            if result.first():
                logger.info("pgvector extension is installed!")
            else:
                logger.error("pgvector extension is not installed!")
    except Exception as e:
        logger.error(f"Connection test failed: {e}")
        raise


if __name__ == "__main__":
    asyncio.run(test_connection())
