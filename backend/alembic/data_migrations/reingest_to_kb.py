"""
Data migration script to re-ingest knowledge base documents after schema changes.
This script clears all knowledge base data and re-ingests from S3.
"""

import sys
from pathlib import Path

# Add the backend directory to Python path
backend_dir = Path(__file__).parent.parent.parent
sys.path.insert(0, str(backend_dir))

import asyncio
import logging
from io import BytesIO
from uuid import UUID

import boto3
from fastapi import UploadFile
from sqlalchemy import delete, func, select

from app.config import settings
from app.db.models import EmbeddingChunk, KnowledgeBaseDocument, KnowledgeBaseDocumentNew, User
from app.db.session import get_db_session
from app.models.s3 import S3Folder
from app.services.knowledge_base_service import KnowledgeBaseService

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class KnowledgeBaseMigration:
    def __init__(self):
        self.s3_client = boto3.client(
            "s3",
            aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
            aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
            region_name=settings.AWS_REGION,
            endpoint_url=settings.s3_endpoint,
        )
        self.kb_service = KnowledgeBaseService()
        self.processed_keys: set[str] = set()

    async def get_all_users(self):
        """Get all user IDs from the database, keeping only the latest user_id for each email."""
        async with get_db_session() as session:
            # Use window function to get the latest user_id for each email
            subquery = select(
                User.id,
                User.email,
                func.row_number().over(partition_by=User.email, order_by=User.created_at.desc()).label("rn"),
            ).subquery()

            # Select only the latest user for each email (row_number = 1)
            result = await session.execute(select(subquery.c.id).where(subquery.c.rn == 1))

            user_ids = [row[0] for row in result.fetchall()]
            logger.info(f"Found {len(user_ids)} unique users to process (deduplicated by email)")
            return user_ids

    async def get_user_documents_from_db(self, user_id: UUID) -> list[tuple[UUID, str, str | None]]:
        """Get all non-folder documents for a user from the database.

        Returns a list of tuples: (document_id, virtual_path, s3_key)
        """
        try:
            async with get_db_session() as session:
                query = select(
                    KnowledgeBaseDocumentNew.id,
                    KnowledgeBaseDocumentNew.virtual_path,
                    KnowledgeBaseDocumentNew.s3_key,
                ).where(
                    KnowledgeBaseDocumentNew.user_id == user_id,
                    KnowledgeBaseDocumentNew.is_folder == False,
                )
                result = await session.execute(query)
                rows = result.fetchall()

                documents: list[tuple[UUID, str, str | None]] = []
                for row in rows:
                    doc_id: UUID = row[0]
                    virtual_path: str = row[1]
                    s3_key: str | None = row[2]

                    # Filter by supported extension using the virtual path or s3_key if present
                    path_for_ext = s3_key or virtual_path
                    if not (path_for_ext.endswith(".tc") or path_for_ext.endswith(".docx")):
                        continue

                    # Validate by filename rules of the DOCUMENTS folder
                    filename = path_for_ext.split("/")[-1]
                    if not S3Folder.validate_extension(filename, S3Folder.DOCUMENTS.value):
                        continue

                    documents.append((doc_id, virtual_path, s3_key))

                logger.info(f"Found {len(documents)} documents in DB for user {user_id}")
                return documents
        except Exception as e:
            logger.error(f"Error querying documents from DB for user {user_id}: {e}")
            return []

    async def re_ingest_document(self, document_id: UUID, virtual_path: str, s3_key: str | None) -> None:
        """Re-ingest a single document.

        - Queries documents from DB.
        - Downloads content from S3 via s3_key,
        - Calls ingest_document to ingest the document
        """
        try:
            # Resolve owning user from DB using the given document_id
            async with get_db_session() as session:
                result = await session.execute(
                    select(KnowledgeBaseDocumentNew.user_id).where(KnowledgeBaseDocumentNew.id == document_id)
                )
                row = result.first()
                if not row:
                    logger.warning(f"No owner found for document {document_id}. Skipping re-ingestion.")
                    return
                user_id = row[0]

            if not s3_key:
                logger.warning(f"Document {document_id} has no s3_key; cannot fetch content. Skipping.")
                return

            # Download file from S3 using stored key
            response = self.s3_client.get_object(Bucket=settings.s3_bucket_name, Key=s3_key)
            file_content = response["Body"].read()

            # Create UploadFile object
            filename = virtual_path.split("/")[-1]
            file = UploadFile(filename=filename, file=BytesIO(file_content))

            # Re-upload and schedule ingestion (converts .docx -> .tc synchronously if needed)
            folder_path = str(Path(virtual_path).parent)
            if not folder_path.startswith("/"):
                folder_path = folder_path if folder_path else "/"
            await self.kb_service.upload_and_ingest_document(
                document_id=str(document_id), user_id=user_id, folder_path=folder_path, file=file
            )
            logger.info(f"Successfully re-ingested document {document_id} from {s3_key} to {virtual_path}")

            # Delete the original .docx only after successful re-upload step
            await self.delete_docx_source_if_present(s3_key)

        except Exception as e:
            logger.error(f"Failed to re-ingest document {document_id}: {e}")

    async def delete_docx_source_if_present(self, s3_key: str) -> None:
        """Delete the original .docx file from S3 if present.

        This should be called only after a successful ingestion to avoid data loss.
        """
        try:
            if not s3_key.lower().endswith(".docx"):
                return

            self.s3_client.delete_object(Bucket=settings.s3_bucket_name, Key=s3_key)
            logger.info(f"Deleted original DOCX from S3: {s3_key}")
        except Exception as e:
            logger.error(f"Failed to delete DOCX {s3_key} from S3: {e}")

    async def migrate_user_documents(self, user_id: UUID) -> None:
        """Migrate all documents for a specific user."""
        logger.info(f"Starting migration for user {user_id}")

        documents = await self.get_user_documents_from_db(user_id)

        if not documents:
            logger.info(f"No documents to migrate for user {user_id}")
            return

        success_count = 0
        for doc_id, virtual_path, s3_key in documents:
            try:
                if s3_key and s3_key in self.processed_keys:
                    continue
                await self.re_ingest_document(doc_id, virtual_path, s3_key)
                success_count += 1
                if s3_key:
                    self.processed_keys.add(s3_key)
            except Exception as e:
                logger.error(f"Failed to migrate document {doc_id} for user {user_id}: {e}")

        logger.info(f"Completed migration for user {user_id}: {success_count}/{len(documents)} documents successful")

    async def run_migration(self):
        """Run the complete migration process."""
        logger.info("Starting knowledge base data migration...")

        # Step 1: Clear existing data
        print("You are about to modify all existing data from the knowledge base. This action is irreversible.")
        print("Reading files from S3 location: ", settings.s3_bucket_name)
        input("Press CTRL+C to exit, Enter to clear existing data...")

        # Step 2: Get all users
        user_ids = await self.get_all_users()

        if not user_ids:
            logger.info("No users found, migration complete")
            return

        # Step 3: Migrate documents for each user
        total_users = len(user_ids)
        for i, user_id in enumerate(user_ids):
            if user_id != UUID("d2c0048b-77c5-4ee2-83b3-64c720b73f9b"):
                continue
            logger.info(f"Processing user {i}/{total_users}: {user_id}")
            await self.migrate_user_documents(user_id)

        logger.info("Knowledge base data migration completed!")


async def main():
    """Main function to run the migration."""
    migration = KnowledgeBaseMigration()
    await migration.run_migration()


if __name__ == "__main__":
    asyncio.run(main())
