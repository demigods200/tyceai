import sys
from pathlib import Path

# Add the backend directory to Python path
sys.path.append(str(Path(__file__).parent.parent))

import asyncio
import time

from sqlalchemy import text

from db.session import get_db_session
from models.s3 import S3Folder
from services.knowledge_base_service import KnowledgeBaseService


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


async def ingest_documents_on_startup():
    knowledge_base_service = KnowledgeBaseService()
    s3_folder_path = S3Folder.KNOWLEDGE_BASE_UPLOADS.value
    async with get_db_session() as session:
        doc_file_paths = await knowledge_base_service.ingest_documents_from_s3(session, s3_folder_path)
        print(f"Ingested {len(doc_file_paths)} documents from '{s3_folder_path}' on startup!")


async def main():
    """Seed database with initial documents."""
    print("Waiting for database to be ready...")
    db_ready = await wait_for_db()
    if not db_ready:
        return

    print("Starting document ingestion...")
    await ingest_documents_on_startup()


if __name__ == "__main__":
    asyncio.run(main())
