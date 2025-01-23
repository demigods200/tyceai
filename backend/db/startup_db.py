import sys
from pathlib import Path

# Add the backend directory to Python path
sys.path.append(str(Path(__file__).parent.parent))

import asyncio
import time

from sqlalchemy import text

from db.ingest_documents import ingest_markdown_documents
from db.session import get_db_session


async def wait_for_db():
    max_retries = 30
    retry_interval = 2

    for i in range(max_retries):
        try:
            async with get_db_session() as session:
                await session.execute(text("SELECT 1"))
                print("Database connection successful!")
                return True
        except Exception as e:
            print(f"Waiting for database... ({i + 1}/{max_retries})")
            if i + 1 == max_retries:
                print(f"Could not connect to database: {str(e)}")
                return False
            time.sleep(retry_interval)


async def main():
    db_ready = await wait_for_db()
    if not db_ready:
        return

    print("\nStarting document ingestion...")
    await ingest_markdown_documents()


if __name__ == "__main__":
    asyncio.run(main())
