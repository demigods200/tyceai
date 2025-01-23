import asyncio
import sys
from pathlib import Path

from sqlalchemy import text

# Add the backend directory to Python path
sys.path.append(str(Path(__file__).parent.parent))
from db.session import get_db_session
from services.search_service import SearchService


async def ingest_markdown_documents():
    search_service = SearchService()
    docs_path = Path(__file__).parent.parent / "rag" / "output_files"

    if not docs_path.exists():
        print(f"Documents directory not found: {docs_path}")
        return

    async with get_db_session() as session:
        # Get list of existing documents to avoid duplicates
        result = await session.execute(text("SELECT content FROM documents"))
        existing_contents = {row[0] for row in result.fetchall()}

        files_processed = 0
        files_skipped = 0

        for file_path in docs_path.glob("*.md"):
            try:
                with open(file_path, "r", encoding="utf-8") as f:
                    content = f.read().strip()

                if content in existing_contents:
                    print(f"Skipping duplicate content from: {file_path.name}")
                    files_skipped += 1
                    continue

                await search_service.ingest_document(session=session, content=content)

                print(f"Ingested: {file_path.name}")
                files_processed += 1

            except Exception as e:
                print(f"Error processing {file_path.name}: {str(e)}")

    print("\nIngestion complete:")
    print(f"- Files processed: {files_processed}")
    print(f"- Files skipped: {files_skipped}")


if __name__ == "__main__":
    asyncio.run(ingest_markdown_documents())
