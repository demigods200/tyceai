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
from app.db.models import EmbeddingChunk, KnowledgeBaseDocument, User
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

    async def clear_knowledge_base_data(self):
        """Clear all data from knowledge_base_documents and embedding_chunk tables."""
        async with get_db_session() as session:
            logger.info("Clearing knowledge base data...")

            # Delete all embedding chunks (will be cascaded from knowledge_base_documents anyway)
            await session.execute(delete(EmbeddingChunk))

            # Delete all knowledge base documents
            result = await session.execute(delete(KnowledgeBaseDocument))
            deleted_count = result.rowcount

            await session.commit()
            logger.info(f"Cleared {deleted_count} knowledge base documents and their chunks")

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

    async def get_user_documents_from_s3(self, user_id: UUID) -> list[str]:
        """Get all documents for a user from S3."""
        prefix = f"{user_id}/{S3Folder.DOCUMENTS.value}/"

        try:
            response = self.s3_client.list_objects_v2(Bucket=settings.s3_bucket_name, Prefix=prefix)

            if "Contents" not in response:
                logger.info(f"No documents found for user {user_id}")
                return []

            documents = []
            for obj in response["Contents"]:
                key = obj["Key"]
                # Skip folders
                if key.endswith("/"):
                    continue

                # Only process allowed extensions
                filename = key.split("/")[-1]
                if S3Folder.validate_extension(filename, S3Folder.DOCUMENTS.value):
                    documents.append(key)

            logger.info(f"Found {len(documents)} documents for user {user_id}")
            return documents

        except Exception as e:
            logger.error(f"Error listing documents for user {user_id}: {e}")
            return []

    async def re_ingest_document(self, s3_key: str) -> None:
        """Re-ingest a single document from S3."""
        try:
            # Download file from S3
            response = self.s3_client.get_object(Bucket=settings.s3_bucket_name, Key=s3_key)
            file_content = response["Body"].read()

            # Create UploadFile object
            filename = s3_key.split("/")[-1]
            file = UploadFile(filename=filename, file=BytesIO(file_content))

            # Ingest using the existing service
            await self.kb_service.ingest_document(file, s3_key)
            logger.info(f"Successfully re-ingested: {s3_key}")

        except Exception as e:
            logger.error(f"Failed to re-ingest {s3_key}: {e}")

    async def migrate_user_documents(self, user_id: UUID) -> None:
        """Migrate all documents for a specific user."""
        logger.info(f"Starting migration for user {user_id}")

        documents = await self.get_user_documents_from_s3(user_id)

        if not documents:
            logger.info(f"No documents to migrate for user {user_id}")
            return

        success_count = 0
        for doc_key in documents:
            try:
                await self.re_ingest_document(doc_key)
                success_count += 1
            except Exception as e:
                logger.error(f"Failed to migrate document {doc_key} for user {user_id}: {e}")

        logger.info(f"Completed migration for user {user_id}: {success_count}/{len(documents)} documents successful")

    async def run_migration(self):
        """Run the complete migration process."""
        logger.info("Starting knowledge base data migration...")

        # Step 1: Clear existing data
        print("You are about to delete all existing data from the knowledge base. This action is irreversible.")
        input("Press CTRL+C to exit, Enter to clear existing data...")
        await self.clear_knowledge_base_data()

        # Step 2: Get all users
        user_ids = await self.get_all_users()

        if not user_ids:
            logger.info("No users found, migration complete")
            return

        # Step 3: Migrate documents for each user
        total_users = len(user_ids)
        for i, user_id in enumerate(user_ids, 1):
            logger.info(f"Processing user {i}/{total_users}: {user_id}")
            await self.migrate_user_documents(user_id)

        logger.info("Knowledge base data migration completed!")


async def main():
    """Main function to run the migration."""
    migration = KnowledgeBaseMigration()
    await migration.run_migration()


if __name__ == "__main__":
    asyncio.run(main())
