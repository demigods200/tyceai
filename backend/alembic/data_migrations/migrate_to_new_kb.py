"""
Data migration script to migrate from old knowledge base schema to new schema.
This script reads files from the old S3 bucket structure and ingests them using the new KB system.

Old S3 structure: <old-bucket-name>/<user_id>/<S3Folder.DOCUMENTS.value>/*
New S3 structure: <new-bucket-name>/documents/<document_id>.<extension>
"""

import sys
from pathlib import Path

# Add the backend directory to Python path
backend_dir = Path(__file__).parent.parent.parent
sys.path.insert(0, str(backend_dir))

import asyncio
import logging
from io import BytesIO
from pathlib import Path
from typing import List, Optional
from uuid import UUID

import boto3
from botocore.exceptions import ClientError
from fastapi import UploadFile
from sqlalchemy import func, insert, select, update

from app.config import settings
from app.db.models import IngestionStatus, KnowledgeBaseDocument, KnowledgeBaseDocumentNew, User
from app.db.session import get_db_session
from app.models.s3 import S3Folder
from app.services.knowledge_base_service import KnowledgeBaseService
from app.utils.s3 import bucket

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class KnowledgeBaseMigration:
    def __init__(self, old_bucket_name: str):
        """
        Initialize the migration with the old bucket name.

        Args:
            old_bucket_name: Name of the old S3 bucket to migrate from
        """
        self.old_bucket_name = old_bucket_name
        self.new_bucket_name = settings.s3_bucket_name

        # S3 client for old bucket
        self.old_s3_client = boto3.client(
            "s3",
            aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
            aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
            region_name=settings.AWS_REGION,
            endpoint_url=None,
        )

        # S3 client for new bucket (same credentials but different bucket)
        self.new_s3_client = boto3.client(
            "s3",
            aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
            aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
            region_name=settings.AWS_REGION,
            endpoint_url=settings.s3_endpoint,
        )

        self.kb_service = KnowledgeBaseService()

    async def get_users_with_old_documents(self) -> List[UUID]:
        """
        Get all users who had documents in the old system.
        We'll get users from the deprecated knowledge_base_documents table if it exists,
        otherwise get all users from the User table.
        """
        async with get_db_session() as session:
            try:
                # Try to get users who had documents in the old system
                result = await session.execute(
                    select(func.distinct(func.split_part(KnowledgeBaseDocument.file_path, "/", 1)))
                )
                user_ids_from_old_docs = [UUID(row[0]) for row in result.fetchall() if row[0]]

                if user_ids_from_old_docs:
                    logger.info(f"Found {len(user_ids_from_old_docs)} users with old documents")
                    return user_ids_from_old_docs
            except Exception as e:
                logger.warning(f"Could not query old documents table: {e}")

            # Fallback: get all users and check S3 for each one
            result = await session.execute(select(User.id))
            all_user_ids = [row[0] for row in result.fetchall()]

            # Filter users who actually have documents in old S3 structure
            users_with_documents = []
            for user_id in all_user_ids:
                if await self.user_has_old_documents(user_id):
                    users_with_documents.append(user_id)

            logger.info(f"Found {len(users_with_documents)} users with documents in old S3 structure")
            return users_with_documents

    async def user_has_old_documents(self, user_id: UUID) -> bool:
        """Check if a user has documents in the old S3 structure."""
        prefix = f"{user_id}/{S3Folder.DOCUMENTS.value}/"

        try:
            response = self.old_s3_client.list_objects_v2(Bucket=self.old_bucket_name, Prefix=prefix, MaxKeys=1)
            return "Contents" in response and len(response["Contents"]) > 0
        except Exception as e:
            logger.error(f"Error checking documents for user {user_id}: {e}")
            return False

    async def get_user_documents_from_old_s3(self, user_id: UUID) -> List[str]:
        """Get all documents for a user from the old S3 bucket structure."""
        prefix = f"{user_id}/{S3Folder.DOCUMENTS.value}/"

        try:
            response = self.old_s3_client.list_objects_v2(Bucket=self.old_bucket_name, Prefix=prefix)

            if "Contents" not in response:
                logger.info(f"No documents found for user {user_id} in old bucket")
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
                else:
                    logger.warning(f"Skipping file with invalid extension: {key}")

            logger.info(f"Found {len(documents)} valid documents for user {user_id}")
            return documents

        except Exception as e:
            logger.error(f"Error listing documents for user {user_id}: {e}")
            return []

    async def migrate_document(self, user_id: UUID, old_s3_key: str) -> Optional[str]:
        """
        Migrate a single document from old S3 structure to new KB system.
        This method performs synchronous upload and ingestion to ensure completion.

        Args:
            user_id: The user ID who owns the document
            old_s3_key: The S3 key in the old bucket structure

        Returns:
            The new document ID if successful, None otherwise
        """
        try:
            # Download file from old S3 bucket
            # logger.info(f"Downloading {old_s3_key} from old bucket")
            response = self.old_s3_client.get_object(Bucket=self.old_bucket_name, Key=old_s3_key)
            file_content = response["Body"].read()

            # Extract filename and preserve folder structure
            # Old structure: user_id/documents/parent_folder/inner_folder/filename.ext
            # New structure: documents/parent_folder/inner_folder/filename.ext
            path_parts = old_s3_key.split("/")
            filename = path_parts[-1]

            # Remove user_id (first part) and keep the rest as folder structure
            # This preserves: documents/parent_folder/inner_folder/
            folder_structure = "/".join(path_parts[1:-1])  # Skip user_id and filename

            # Upload and ingest synchronously (no background job)
            logger.info(f"Uploading and ingesting {filename} to {folder_structure}/ for user {user_id}")

            document_id = await self._upload_and_ingest_document_sync(
                user_id=user_id,
                folder_path=folder_structure,
                filename=filename,
                file_content=file_content,
            )

            logger.info(f"Successfully migrated {old_s3_key} -> {document_id} ({folder_structure}/{filename})")
            return str(document_id)

        except Exception as e:
            logger.error(f"Failed to migrate document {old_s3_key} for user {user_id}: {e}")
            return None

    async def _upload_and_ingest_document_sync(
        self, user_id: UUID, folder_path: str, filename: str, file_content: bytes
    ) -> str:
        """
        Synchronously upload and ingest a document without using background jobs.
        This is specifically for the migration script to ensure completion.
        """

        # Validate file extension
        if not S3Folder.validate_extension(filename, S3Folder.DOCUMENTS.value):
            allowed = S3Folder.get_extensions(S3Folder.DOCUMENTS.value)
            raise Exception(f"Invalid file extension for {filename}. Allowed: {', '.join(allowed)}.")

        # Set virtual path (user-facing path)
        virtual_path = str(Path(folder_path) / filename)

        # Use a single transaction for both database and S3 operations
        async with get_db_session() as session:
            # Ensure parent folders exist in the database
            await self.kb_service._create_folders_recursive(session, user_id, folder_path)

            # Create document metadata record
            document_stmt = (
                insert(KnowledgeBaseDocumentNew)
                .values(
                    user_id=user_id,
                    virtual_path=virtual_path,
                    s3_key=None,  # Temporary empty value
                    ingestion_status=IngestionStatus.pending,
                )
                .returning(KnowledgeBaseDocumentNew.id)
            )

            result = await session.execute(document_stmt)
            document_id = result.scalar()

            if not document_id:
                raise Exception("Failed to create document record")

            # Generate S3 key based on document ID
            s3_key = self.kb_service._get_document_s3_key(document_id, virtual_path)

            # Update the record with the actual S3 key
            await session.execute(
                update(KnowledgeBaseDocumentNew).where(KnowledgeBaseDocumentNew.id == document_id).values(s3_key=s3_key)
            )

            try:
                # Upload to S3
                # logger.info(f"Uploading to S3: {s3_key}")
                bucket.put_object(Key=s3_key, Body=file_content)
            except ClientError as e:
                # Let the transaction auto-rollback by re-raising the exception
                error_code = e.response.get("Error", {}).get("Code", "Unknown")
                if error_code == "NoSuchBucket":
                    raise Exception("S3 bucket not found")
                elif error_code in ["InvalidAccessKeyId", "SignatureDoesNotMatch"]:
                    raise Exception("Invalid S3 credentials")
                else:
                    raise Exception(f"Failed to upload to S3: {str(e)}")

            # Commit the transaction (both DB and S3 operations succeeded)
            await session.commit()

        # Now perform ingestion synchronously (no background job)
        # logger.info(f"Starting synchronous ingestion for {document_id}")
        file_obj = UploadFile(filename=filename, file=BytesIO(file_content))
        await self.kb_service.ingest_document(document_id, file_obj)

        # logger.info(f"Completed synchronous ingestion for {document_id}")
        return str(document_id)

    async def migrate_user_documents(self, user_id: UUID) -> dict:
        """
        Migrate all documents for a specific user.

        Returns:
            Dict with migration statistics
        """
        logger.info(f"Starting migration for user {user_id}")

        documents = await self.get_user_documents_from_old_s3(user_id)

        if not documents:
            logger.warning(f"No documents to migrate for user {user_id}")
            return {"total": 0, "success": 0, "failed": 0}

        success_count = 0
        failed_count = 0

        for old_s3_key in documents:
            try:
                result = await self.migrate_document(user_id, old_s3_key)
                if result:
                    success_count += 1
                else:
                    failed_count += 1
            except Exception as e:
                logger.error(f"Failed to migrate document {old_s3_key} for user {user_id}: {e}")
                failed_count += 1

        stats = {"total": len(documents), "success": success_count, "failed": failed_count}

        logger.info(
            f"Completed migration for user {user_id}: "
            f"{success_count}/{len(documents)} documents successful, "
            f"{failed_count} failed"
        )

        return stats

    async def run_migration(self, dry_run: bool = False):
        """
        Run the complete migration process.

        Args:
            dry_run: If True, only analyze what would be migrated without actually doing it
        """
        logger.info(f"Starting knowledge base migration from {self.old_bucket_name} to {self.new_bucket_name}")

        if dry_run:
            logger.info("DRY RUN MODE - No actual migration will be performed")

        # Get all users with documents in the old system
        user_ids = await self.get_users_with_old_documents()

        if not user_ids:
            logger.warning("No users with old documents found, migration complete")
            return

        total_stats = {"total": 0, "success": 0, "failed": 0}

        # Migrate documents for each user
        total_users = len(user_ids)
        for i, user_id in enumerate(user_ids, 1):
            logger.info(f"\n==============================\nProcessing user {i}/{total_users}: {user_id}")

            if dry_run:
                # In dry run, just count documents
                documents = await self.get_user_documents_from_old_s3(user_id)
                total_stats["total"] += len(documents)
                logger.info(f"Would migrate {len(documents)} documents for user {user_id}")
            else:
                # Actual migration
                user_stats = await self.migrate_user_documents(user_id)
                total_stats["total"] += user_stats["total"]
                total_stats["success"] += user_stats["success"]
                total_stats["failed"] += user_stats["failed"]

        # Final summary
        if dry_run:
            logger.info(
                f"DRY RUN COMPLETE: Would migrate {total_stats['total']} documents " f"for {total_users} users\n"
            )
        else:
            logger.info(
                f"\nMIGRATION COMPLETE: Processed {total_stats['total']} documents "
                f"for {total_users} users - "
                f"{total_stats['success']} successful, {total_stats['failed']} failed"
            )


async def main():
    """Main function to run the migration."""
    import argparse

    parser = argparse.ArgumentParser(description="Migrate knowledge base from old to new schema")
    parser.add_argument("old_bucket_name", help="Name of the old S3 bucket to migrate from")
    parser.add_argument("--dry-run", action="store_true", help="Perform a dry run to see what would be migrated")

    args = parser.parse_args()
    logger.info(f"Migrating from {args.old_bucket_name} to {settings.s3_bucket_name}")

    migration = KnowledgeBaseMigration(args.old_bucket_name)

    if not args.dry_run:
        print(f"You are about to migrate documents from {args.old_bucket_name} to {settings.s3_bucket_name}")
        print("This will upload files to the new bucket and create new database records.")
        # input("Press CTRL+C to exit, Enter to continue...")

    await migration.run_migration(dry_run=args.dry_run)


if __name__ == "__main__":
    asyncio.run(main())
