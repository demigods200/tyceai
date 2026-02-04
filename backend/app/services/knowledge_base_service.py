import asyncio
import io
import json
import logging
import re
import zipfile
from datetime import datetime
from io import BytesIO
from pathlib import Path
from uuid import UUID, uuid4

import cohere
from botocore.exceptions import ClientError
from fastapi import HTTPException, UploadFile
from pydantic import BaseModel
from pypdf import PdfReader, PdfWriter
from sqlalchemy import ColumnElement, asc, case, delete, desc, func, or_, select, text, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.db.models import IngestionStatus, KnowledgeBaseDocumentNew, Organization, User
from app.db.session import AsyncSessionLocal, get_db_session
from app.models.knowledge_base_document import (
    CreateFolderResponse,
    FileResponse,
    KBVirtualPath,
    KnowledgeBaseDocumentResponse,
    ListDocumentsSortBy,
    OrderDirection,
    SearchKnowledgeBaseResponse,
)
from app.models.s3 import Document, S3Folder
from app.services.document_parser.parser import DocumentParser
from app.utils.documents import all_ancestor_dirs, is_pdf_likely_too_slow, is_tc_likely_too_slow
from app.utils.email import extract_domain, is_public_email_domain
from app.utils.embedding import embed_with_retry
from app.utils.files import TyceFile
from app.utils.s3 import bucket
from app.utils.sqs import sqs_queue

logger = logging.getLogger(__name__)

logging.basicConfig(level=logging.INFO)


class ChunkSearchResult(BaseModel):
    doc_id: str
    virtual_path: str
    doc_score: float
    summary: str | None
    content: str | None
    html_content: str | None
    chunk_index: int


class RankedChunk(BaseModel):
    """A chunk with its Cohere rerank relevance score."""

    chunk: ChunkSearchResult
    relevance_score: float


class KnowledgeBaseService:
    def __init__(
        self,
        k: int = 60,
        final_doc_limit: int = 20,
    ):
        self.k = k  # smoothing factor for hybrid search
        self.cohere_client = cohere.ClientV2(settings.COHERE_API_KEY)
        self.final_doc_limit = final_doc_limit

    async def get_or_create_organization(
        self, session: AsyncSession, user_id: UUID, user_email: str | None = None
    ) -> Organization | None:
        """
        Get or auto-create organization for user's domain.
        Uses atomic INSERT ... ON CONFLICT to handle concurrent requests safely.

        Returns None (no org created) if:
        - User has public email domain (gmail.com, outlook.com, etc.)
        - User has invalid/missing email
        """

        if not user_email:
            user = await session.scalar(select(User).where(User.id == user_id))
            if not user:
                return None
            user_email = user.email

        # BLOCK: Don't create org for public email domains
        if is_public_email_domain(user_email):
            logger.info(f"Skipping org creation for public email domain: {user_email}")
            return None

        domain = extract_domain(user_email)
        if not domain:
            logger.info(f"Skipping org creation for invalid email: {user_email}")
            return None

        # Use INSERT ... ON CONFLICT to atomically get-or-create
        # This prevents race conditions when multiple users from the same domain make concurrent requests
        stmt = insert(Organization).values(
            name=domain.split(".")[0].title(),
            domain=domain,
            created_by=user_id,
        )

        # On conflict (domain already exists), do nothing and return the existing row
        stmt = stmt.on_conflict_do_nothing(
            index_elements=[func.lower(Organization.domain)]  # Match the functional index on lower(domain)
        ).returning(Organization)

        result = await session.execute(stmt)
        org = result.scalar_one_or_none()

        if org:
            logger.info(f"Created new organization for domain: {domain}")
            return org

        # If insert returned nothing, organization already exists - fetch it
        org = await session.scalar(select(Organization).where(func.lower(Organization.domain) == domain.lower()))

        if org:
            logger.debug(f"Found existing organization for domain: {domain}")

        return org

    async def _build_access_condition(
        self, session: AsyncSession, user_id: UUID, user_email: str | None = None
    ) -> ColumnElement[bool]:
        """
        Build a SQLAlchemy condition that allows access to:
        - Personal drive documents owned by the user
        - Shared drive documents in the user's organization

        Returns a condition that can be used in WHERE clauses.
        """
        conditions = [
            # Personal documents owned by user (organization_id IS NULL)
            (KnowledgeBaseDocumentNew.organization_id.is_(None))
            & (KnowledgeBaseDocumentNew.user_id == user_id)
        ]

        # Add shared drive access if user has an organization
        if user_email:
            user_org = await self.get_or_create_organization(session, user_id, user_email)
            if user_org:
                conditions.append(
                    # Shared documents in user's organization (organization_id IS NOT NULL)
                    (KnowledgeBaseDocumentNew.organization_id == user_org.id)
                )

        return or_(*conditions) if len(conditions) > 1 else conditions[0]

    @staticmethod
    def get_document_s3_key(document_id: str, filename: str) -> str:
        dot_extension = Path(filename).suffix.lower()
        if dot_extension == ".docx":
            return f"original_doc/{document_id}{dot_extension}"
        return f"{S3Folder.DOCUMENTS.value}/{document_id}{dot_extension}"

    async def upload_and_ingest_document(
        self,
        document_id: str | None,
        user_id: UUID,
        folder_path: str,
        file: UploadFile,
        create_folders: bool = True,
        user_email: str | None = None,
    ) -> Document:
        """Upload to S3 first, then write DB metadata, then schedule ingestion."""

        if not file.filename:
            raise HTTPException(status_code=400, detail="File must have a filename.")

        # In case folder upload (webkitdirectory) the filename is a full path
        actual_filename = Path(file.filename).name

        if not S3Folder.validate_extension(actual_filename, S3Folder.DOCUMENTS.value):
            raise HTTPException(status_code=415, detail="Unsupported file format")

        try:
            # The file pointer is reset once it's read, so keep a copy in memory
            file_content = await file.read()
            original_file_key: str | None = None

            # If a DOCX file is uploaded, convert it to Tyce (.tc) format
            try:
                if Path(actual_filename).suffix.lower() == ".docx":
                    original_file_key = f"original_doc/{uuid4()}.docx"
                    _ = bucket.put_object(Key=original_file_key, Body=file_content)
                    parser = DocumentParser(BytesIO(file_content))
                    tiptap_document = parser.parse()
                    file_content = tiptap_document.model_dump_json().encode("utf-8")
                    actual_filename = Path(actual_filename).with_suffix(f".{TyceFile.Document}").name
            except Exception as conversion_error:
                logger.error(
                    f"Failed to convert DOCX to Tyce format for '{actual_filename}': {conversion_error}",
                    exc_info=True,
                )
                raise HTTPException(status_code=400, detail="Failed to convert DOCX file to Tyce format")

            virtual_path = str(Path(folder_path) / actual_filename)
            fixed_document_id = document_id or str(uuid4())
            s3_key = self.get_document_s3_key(fixed_document_id, virtual_path)
            file_size = len(file_content)

            # 1. Upload to S3 BEFORE touching the DB to avoid holding a DB connection
            try:
                _ = bucket.put_object(Key=s3_key, Body=file_content)
            except ClientError as e:
                error_code = e.response.get("Error", {}).get("Code", "Unknown")
                if error_code == "NoSuchBucket":
                    raise HTTPException(status_code=503, detail="S3 bucket not found")
                elif error_code in ["InvalidAccessKeyId", "SignatureDoesNotMatch"]:
                    raise HTTPException(status_code=503, detail="Invalid S3 credentials")
                else:
                    raise HTTPException(status_code=500, detail=f"Failed to upload to S3: {str(e)}")

            # 2. Write DB metadata
            try:
                async with get_db_session() as session:
                    if create_folders:
                        await self._create_folders_recursive(session, user_id, folder_path, user_email)

                    document = await self._save_document(
                        session=session,
                        document_id=fixed_document_id,
                        user_id=user_id,
                        virtual_path=virtual_path,
                        original_file_key=original_file_key,
                        file_size=file_size,
                        user_email=user_email,
                    )
                    # Ensure returned key matches what we uploaded
                    document.key = s3_key
            except Exception:
                # Roll back S3 object since DB failed
                try:
                    _ = bucket.Object(s3_key).delete()
                except Exception as delete_err:
                    logger.error(f"Failed to delete S3 object after DB error: {delete_err}", exc_info=True)
                raise

                # If we reach here, both operations succeeded - transaction will auto-commit

            # 3. Only after both DB and S3 operations succeed, schedule the background job
            message_body = json.dumps(
                {
                    "document_id": str(document.id),
                    "user_id": str(user_id),
                }
            )
            logger.info("Sending SQS message: %s", message_body)
            response = sqs_queue.send_message(
                MessageBody=message_body,
            )
            logger.info("Ingestion queued! Message ID: %s", response["MessageId"])
            return document  # Return the user-facing path

        except HTTPException:
            raise
        except Exception as e:
            logger.error(e, exc_info=True)
            raise HTTPException(status_code=500, detail=f"Unexpected error during upload: {str(e)}")

    async def generate_presigned_upload_url(
        self,
        document_id: str | None,
        filename: str,
        content_type: str,
    ) -> tuple[str, str]:
        """Generate a presigned URL for uploading a file directly to S3.

        Returns:
            tuple: (document_id, presigned_url)
        """
        document_id = document_id or str(uuid4())
        s3_key = self.get_document_s3_key(document_id, filename)
        try:
            presigned_url = bucket.meta.client.generate_presigned_url(
                "put_object",
                Params={
                    "Bucket": bucket.name,
                    "Key": s3_key,
                    "ContentType": content_type,
                },
                ExpiresIn=3600,
            )
            return document_id, presigned_url

        except ClientError as e:
            logger.error(f"Error generating presigned URL: {str(e)}")
            raise HTTPException(status_code=500, detail=f"Failed to generate upload URL: {str(e)}")

    async def create_document_from_s3(
        self,
        user_id: UUID,
        document_id: str,
        virtual_path: str,
        user_email: str | None = None,
    ) -> Document:
        """Create a document entry in the database for a file that was uploaded directly to S3."""

        filename = Path(virtual_path).name
        s3_key = self.get_document_s3_key(document_id, filename)
        original_file_key: str | None = None

        # Get file size from S3 object
        file_size: int | None = None
        try:
            s3_object = bucket.Object(s3_key)
            file_size = s3_object.content_length
        except Exception as e:
            logger.warning(f"Could not get file size from S3 for {s3_key}: {e}")

        is_long_document = False
        # If a DOCX file is uploaded, convert it to Tyce (.tc) format
        try:
            if Path(filename).suffix.lower() == ".docx":
                # Get original document
                original_file_key = s3_key
                s3_object = bucket.Object(s3_key)
                file_response = s3_object.get()
                original_file_content = file_response["Body"].read()

                # Convert to .tc
                parser = DocumentParser(BytesIO(original_file_content))
                tiptap_document = parser.parse()
                file_content = tiptap_document.model_dump_json().encode("utf-8")
                filename = Path(filename).with_suffix(f".{TyceFile.Document}").name

                s3_key = self.get_document_s3_key(document_id, filename)
                _ = bucket.put_object(Key=s3_key, Body=file_content)
                file_size = len(file_content)  # Update file_size to reflect the converted .tc file
                is_long_document = is_tc_likely_too_slow(file_content.decode("utf-8"))
            elif Path(filename).suffix.lower() == ".pdf":
                s3_object = bucket.Object(s3_key)
                file_response = s3_object.get()
                original_file_content = file_response["Body"].read()
                is_long_document = is_pdf_likely_too_slow(original_file_content)
        except Exception as conversion_error:
            logger.error(
                f"Failed to convert DOCX to Tyce format for '{filename}': {conversion_error}",
                exc_info=True,
            )
            raise HTTPException(status_code=400, detail="Failed to convert DOCX file to Tyce format")

        virtual_path = str(Path(virtual_path).parent / filename)  # In case the extension was changed

        try:
            async with AsyncSessionLocal.begin() as session:
                document = await self._save_document(
                    session=session,
                    document_id=document_id,
                    user_id=user_id,
                    virtual_path=virtual_path,
                    original_file_key=original_file_key,
                    file_size=file_size,
                    user_email=user_email,
                    is_long_document=is_long_document,
                )
                logger.info(f"Created document from S3: {document_id}, {virtual_path}")
                # Ensure returned key matches what we uploaded
                document.key = s3_key
                update_stmt = (
                    update(KnowledgeBaseDocumentNew)
                    .where(KnowledgeBaseDocumentNew.id == document_id, KnowledgeBaseDocumentNew.user_id == user_id)
                    .values(updated_at=datetime.now())
                )
                await session.execute(update_stmt)
        except Exception:
            # Roll back S3 object since DB failed
            try:
                _ = bucket.Object(s3_key).delete()
                if original_file_key:
                    _ = bucket.Object(original_file_key).delete()
            except Exception as delete_err:
                logger.error(f"Failed to delete S3 object after DB error: {delete_err}", exc_info=True)
            raise

        try:
            message_body = json.dumps(
                {
                    "document_id": str(document.id),
                    "user_id": str(user_id),
                }
            )
            logger.info("Sending SQS message for S3 upload: %s", message_body)
            response = sqs_queue.send_message(
                MessageBody=message_body,
            )
            logger.info("Ingestion queued! Message ID: %s", response["MessageId"])

            return document
        except Exception as e:
            logger.error(f"Failed to queue ingestion for document: {document_id}")
            raise HTTPException(status_code=500, detail=f"Failed to queue ingestion for document: {str(e)}")

    async def _save_document(
        self,
        session: AsyncSession,
        document_id: str,
        user_id: UUID,
        virtual_path: str,
        original_file_key: str | None = None,
        file_size: int | None = None,
        user_email: str | None = None,
        is_long_document: bool = False,
    ) -> Document:
        """Save document metadata to the knowledge base document table and return document_id and s3_key."""
        s3_key = self.get_document_s3_key(document_id, virtual_path)

        # Determine organization from path (NULL = personal, NOT NULL = shared)
        organization_id = None
        if virtual_path.startswith("shared-drives/"):
            # Get or create organization for shared drive
            org = await self.get_or_create_organization(session, user_id, user_email or "")
            organization_id = org.id if org else None

        document_stmt = insert(KnowledgeBaseDocumentNew).values(
            id=document_id,
            user_id=user_id,
            virtual_path=virtual_path,
            s3_key=s3_key,
            original_file_key=original_file_key,
            ingestion_status=IngestionStatus.pending,
            file_size=file_size,
            organization_id=organization_id,
            is_long_document=is_long_document,
        )

        document_stmt = document_stmt.on_conflict_do_update(
            index_elements=[KnowledgeBaseDocumentNew.id],
            set_=dict(
                s3_key=document_stmt.excluded.s3_key,
                virtual_path=document_stmt.excluded.virtual_path,
                ingestion_status=IngestionStatus.pending,
                updated_at=datetime.now(),
                file_size=document_stmt.excluded.file_size,
                organization_id=document_stmt.excluded.organization_id,
                is_long_document=document_stmt.excluded.is_long_document,
            ),
        ).returning(KnowledgeBaseDocumentNew.id)

        result = await session.execute(document_stmt)
        created_document_id = result.scalar()

        if not created_document_id:
            raise HTTPException(status_code=500, detail="Failed to save document metadata")

        logger.info(f"Document metadata saved with document_id: {created_document_id}, s3_key: {s3_key}")
        return Document(
            id=created_document_id,
            key=s3_key,
            url="",
            is_folder=False,
            virtual_path=virtual_path,
        )

    async def _update_document_status(self, document_id: str, status: IngestionStatus):
        try:
            async with get_db_session() as session:
                await session.execute(
                    update(KnowledgeBaseDocumentNew)
                    .where(KnowledgeBaseDocumentNew.id == document_id)
                    .values(ingestion_status=status)
                )
        except Exception as status_update_error:
            logger.error(f"Failed to update document status to failed: {status_update_error}")

    async def delete_document(
        self, session: AsyncSession, user_id: UUID, document_ids: list[str], user_email: str | None = None
    ) -> list[str]:
        """Delete a document or folder from the knowledge base tables by document_id."""
        try:
            access_condition = await self._build_access_condition(session, user_id, user_email)
            query = (
                delete(KnowledgeBaseDocumentNew)
                .where(access_condition, KnowledgeBaseDocumentNew.id.in_(document_ids))
                .returning(KnowledgeBaseDocumentNew)
            )

            deleted_documents = await session.scalars(query)

            if not deleted_documents:
                return []

            s3_keys: list[str] = []
            conditions: list[ColumnElement[bool]] = []

            for deleted_document in deleted_documents:
                if deleted_document.s3_key is not None:
                    s3_keys.append(deleted_document.s3_key)
                    continue

                # For folders, find all documents that start with the folder's virtual_path
                virtual_path = deleted_document.virtual_path
                if not virtual_path.endswith("/"):
                    virtual_path += "/"
                conditions.append(KnowledgeBaseDocumentNew.virtual_path.startswith(virtual_path))

            if conditions:
                # Find all documents in this folder
                folder_query = (
                    delete(KnowledgeBaseDocumentNew)
                    .where(access_condition, or_(*conditions))
                    .returning(KnowledgeBaseDocumentNew)
                )
                deleted_documents = await session.scalars(folder_query)
                s3_keys.extend([doc.s3_key for doc in deleted_documents if doc.s3_key is not None])

            return s3_keys
        except Exception as e:
            logger.error(f"Error deleting from database for document_ids {document_ids}: {e}", exc_info=True)
            raise e

    async def create_folder(
        self, user_id: UUID, path: str, recursive: bool = False, user_email: str | None = None
    ) -> tuple[str, str]:
        # Ensure the path ends with "/" to indicate it's a folder
        if not path.endswith("/"):
            path += "/"

        async with get_db_session() as session:
            if recursive:
                # Create all folders in the path (including the target folder)
                await self._create_folders_recursive(session, user_id, path, user_email)

                # Get the target folder ID (it was just created)
                folder_query = select(KnowledgeBaseDocumentNew).where(
                    KnowledgeBaseDocumentNew.user_id == user_id,
                    KnowledgeBaseDocumentNew.virtual_path == path,
                    KnowledgeBaseDocumentNew.is_folder == True,
                )
                folder = await session.scalar(folder_query)
                if folder:
                    return str(folder.id), path
                else:
                    raise HTTPException(status_code=500, detail="Failed to create folder")
            else:
                folder_id = await self._create_single_folder(session, user_id, path, user_email)
                return folder_id, path

    def _build_bulk_folder_insert_stmt(self):
        return """
        WITH input_paths AS (
            SELECT DISTINCT UNNEST(CAST(:paths AS text[])) AS virtual_path
        ),
        ins AS (
            INSERT INTO knowledge_base_document_new
                (user_id, virtual_path, s3_key, ingestion_status, organization_id, created_at, updated_at)
            SELECT
                :user_id,
                p.virtual_path,
                NULL,
                NULL,
                CASE
                    WHEN p.virtual_path LIKE 'shared-drives%' THEN CAST(:organization_id AS UUID)
                    ELSE NULL
                END,
                now(),
                now()
            FROM input_paths p
            WHERE NOT EXISTS (
                SELECT 1
                FROM knowledge_base_document_new k
                WHERE (
                    -- For shared drives: check by organization_id + virtual_path
                    (p.virtual_path LIKE 'shared-drives%'
                     AND k.organization_id = CAST(:organization_id AS UUID)
                     AND k.virtual_path = p.virtual_path)
                    OR
                    -- For personal drives: check by user_id + virtual_path
                    (p.virtual_path NOT LIKE 'shared-drives%'
                     AND k.user_id = :user_id
                     AND k.virtual_path = p.virtual_path)
                )
            )
            RETURNING id, virtual_path
        )
        SELECT id, virtual_path FROM ins;
        """

    async def create_bulk_folders(
        self, user_id: UUID, folders: list[str], user_email: str | None = None
    ) -> list[CreateFolderResponse]:
        paths_to_create = all_ancestor_dirs(folders)

        async with get_db_session() as session:
            # Check if any shared-drives paths exist, get or create organization once
            has_shared_drives = any(path.startswith(KBVirtualPath.SHARED_DRIVES) for path in paths_to_create)
            organization_id = None

            if has_shared_drives and user_email:
                org = await self.get_or_create_organization(session, user_id, user_email)
                organization_id = org.id if org else None

            insert_stmt = text(self._build_bulk_folder_insert_stmt())
            result = await session.execute(
                insert_stmt, {"paths": paths_to_create, "user_id": user_id, "organization_id": organization_id}
            )
            result = result.mappings().all()
        return [CreateFolderResponse(folder_id=str(row.id), virtual_path=row.virtual_path) for row in result]

    async def _create_folders_recursive(
        self, session: AsyncSession, user_id: UUID, target_path: str, user_email: str | None = None
    ) -> None:
        """Create all folders in the path recursively, including the target folder."""
        # Check if path is under documents or shared-drives

        is_documents = (
            target_path.startswith(S3Folder.DOCUMENTS.value)
            or target_path == S3Folder.DOCUMENTS.value
            or target_path == f"{S3Folder.DOCUMENTS.value}/"
        )

        if not target_path or (
            is_documents and (target_path == S3Folder.DOCUMENTS.value or target_path == f"{S3Folder.DOCUMENTS.value}/")
        ):
            return

        # Ensure target_path ends with "/" for folder
        if not target_path.endswith("/"):
            target_path += "/"

        path_obj = Path(target_path.rstrip("/"))
        is_shared_drive = target_path.startswith(KBVirtualPath.SHARED_DRIVES)

        # Safety check: ensure the path is actually under documents or shared-drives folder
        if not (is_shared_drive or path_obj.is_relative_to(S3Folder.DOCUMENTS.value)):
            raise HTTPException(
                status_code=400, detail=f"Path '{target_path}' is not within the documents or shared-drives folder"
            )

        folders_to_create = []
        max_iterations = 20  # Safety limit to prevent infinite loops
        iterations = 0

        # Build list of all folder paths that need to exist
        root_path = Path(KBVirtualPath.SHARED_DRIVES.value) if is_shared_drive else Path(KBVirtualPath.DOCUMENTS.value)
        current_path = path_obj
        while current_path != root_path:
            iterations += 1
            if iterations > max_iterations:
                raise HTTPException(
                    status_code=400, detail=f"Path depth too deep or invalid path structure: {target_path}"
                )

            folder_virtual_path = str(current_path) + "/"
            folders_to_create.append(folder_virtual_path)
            current_path = current_path.parent

        folders_to_create.reverse()
        for folder_virtual_path in folders_to_create:
            await self._create_single_folder(session, user_id, folder_virtual_path, user_email)

    async def _create_single_folder(
        self, session: AsyncSession, user_id: UUID, virtual_path: str, user_email: str | None = None
    ) -> str:
        """Create a single folder if it doesn't exist. Returns folder_id."""
        # Determine organization from path (NULL = personal, NOT NULL = shared)
        organization_id = None
        if virtual_path.startswith("shared-drives/"):
            # Get or create organization for shared drive
            org = await self.get_or_create_organization(session, user_id, user_email or "")
            organization_id = org.id if org else None

        # Build existence check based on drive type
        if organization_id:
            # For shared drives: check by organization_id + virtual_path
            existing_folder_query = select(KnowledgeBaseDocumentNew).where(
                KnowledgeBaseDocumentNew.organization_id == organization_id,
                KnowledgeBaseDocumentNew.virtual_path == virtual_path,
                KnowledgeBaseDocumentNew.is_folder == True,
            )
        else:
            # For personal drives: check by user_id + virtual_path
            existing_folder_query = select(KnowledgeBaseDocumentNew).where(
                KnowledgeBaseDocumentNew.user_id == user_id,
                KnowledgeBaseDocumentNew.virtual_path == virtual_path,
                KnowledgeBaseDocumentNew.is_folder == True,
            )

        existing_folder = await session.scalar(existing_folder_query)

        if existing_folder:
            return str(existing_folder.id)

        try:
            folder_stmt = (
                insert(KnowledgeBaseDocumentNew)
                .values(
                    user_id=user_id,
                    virtual_path=virtual_path,
                    s3_key=None,  # folders are not stored in S3
                    ingestion_status=None,  # Folders don't get ingested
                    organization_id=organization_id,
                )
                .returning(KnowledgeBaseDocumentNew.id)
            )

            result = await session.execute(folder_stmt)
            folder_id = result.scalar()

            if not folder_id:
                raise HTTPException(status_code=500, detail="Failed to create folder")

            return str(folder_id)

        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Failed to create folder {virtual_path}: {e}")
            raise HTTPException(status_code=500, detail=f"Failed to create folder: {e}")

    async def get_document_by_id(
        self, user_id: UUID, session: AsyncSession, document_id: str, user_email: str | None = None
    ) -> KnowledgeBaseDocumentNew | None:
        """Get a document by its ID and validate user access (personal or shared org documents)."""
        access_condition = await self._build_access_condition(session, user_id, user_email)
        query = select(KnowledgeBaseDocumentNew).where(KnowledgeBaseDocumentNew.id == document_id, access_condition)
        return await session.scalar(query)

    async def get_document_content(
        self, user_id: UUID, document_id: str, user_email: str | None = None
    ) -> tuple[str, bytes | None]:
        """Get document name and content bytes by document ID with user access validation."""
        async with AsyncSessionLocal() as session:
            access_condition = await self._build_access_condition(session, user_id, user_email)
            query = select(KnowledgeBaseDocumentNew).where(
                KnowledgeBaseDocumentNew.id == document_id,
                KnowledgeBaseDocumentNew.is_folder == False,
                access_condition,
            )
            document = await session.scalar(query)

        if not document:
            raise HTTPException(
                status_code=404,
                detail="Document not found or you don't have access to it",
            )

        document_path = document.virtual_path
        document_bytes = None
        if document.s3_key:
            try:
                s3_object = bucket.Object(document.s3_key)
                file_response = s3_object.get()
                document_bytes = file_response["Body"].read()
            except Exception as e:
                logger.error(f"Error fetching document content for {document_id}: {e}")
                raise HTTPException(status_code=500, detail=f"Failed to fetch document content: {e}")

        return document_path, document_bytes

    async def update_last_opened(
        self, user_id: UUID, session: AsyncSession, document_id: str, user_email: str | None = None
    ):
        """Update the last_opened_at timestamp for a document and its parent folder without changing updated_at."""
        access_condition = await self._build_access_condition(session, user_id, user_email)
        now = datetime.now()

        # Update the document itself
        update_stmt = (
            update(KnowledgeBaseDocumentNew)
            .where(KnowledgeBaseDocumentNew.id == document_id, access_condition)
            .values(last_opened_at=now, updated_at=KnowledgeBaseDocumentNew.updated_at)
            .returning(KnowledgeBaseDocumentNew.virtual_path)
        )
        result = await session.execute(update_stmt)
        row = result.first()

        if row and row.virtual_path:
            # Derive parent folder path (e.g., "documents/reports/q1/file.docx" -> "documents/reports/q1/")
            path_parts = row.virtual_path.split("/")
            if len(path_parts) > 2:  # Must have at least root folder + parent folder + filename
                parent_path = "/".join(path_parts[:-1]) + "/"
                # Update parent folder's last_opened_at
                parent_update_stmt = (
                    update(KnowledgeBaseDocumentNew)
                    .where(KnowledgeBaseDocumentNew.virtual_path == parent_path, access_condition)
                    .values(last_opened_at=now, updated_at=KnowledgeBaseDocumentNew.updated_at)
                )
                await session.execute(parent_update_stmt)

    async def retry_ingestion(
        self,
        session: AsyncSession,
        user_id: UUID,
        document_id: str,
        user_email: str | None = None,
    ) -> None:
        """Retry ingestion for a failed document by queueing it to SQS."""
        document = await self.get_document_by_id(user_id, session, document_id, user_email)
        if not document:
            raise HTTPException(status_code=404, detail="Document not found")

        if document.is_folder:
            raise HTTPException(status_code=400, detail="Cannot retry ingestion for folders")

        await session.execute(
            update(KnowledgeBaseDocumentNew)
            .where(KnowledgeBaseDocumentNew.id == document_id)
            .values(ingestion_status=IngestionStatus.pending)
        )
        await session.commit()

        message_body = json.dumps(
            {
                "document_id": str(document_id),
                "user_id": str(user_id),
            }
        )
        response = sqs_queue.send_message(MessageBody=message_body)
        logger.info(f"Retry ingestion queued! Message ID: {response['MessageId']}")

    def _cohere_rerank_chunks(
        self, chunks: list[ChunkSearchResult], query_text: str, top_n: int = 50
    ) -> list[RankedChunk]:
        """
        Re-rank individual chunks using Cohere's rerank API.

        Args:
            chunks: List of chunks from hybrid search
            query_text: Original search query
            top_n: Maximum number of chunks to return

        Returns:
            Re-ranked list of chunks ordered by relevance
        """
        if not chunks:
            return []

        chunks_with_content = [c for c in chunks if c.content]
        if not chunks_with_content:
            return []

        chunk_texts = [chunk.content for chunk in chunks_with_content if chunk.content]

        try:
            response = self.cohere_client.rerank(
                model="rerank-v4.0-fast",
                query=query_text,
                documents=chunk_texts,
                top_n=min(top_n, len(chunks_with_content)),
            )
        except Exception as e:
            logger.error(f"Cohere rerank failed: {e}", exc_info=True)
            # Fallback: return chunks in original order with their doc_score
            return [RankedChunk(chunk=chunk, relevance_score=chunk.doc_score) for chunk in chunks_with_content[:top_n]]

        ranked_chunks = []
        for result in response.results:
            chunk = chunks_with_content[result.index]
            ranked_chunks.append(RankedChunk(chunk=chunk, relevance_score=result.relevance_score))

        logger.info(f"Cohere rerank returned {len(ranked_chunks)} chunks")
        return ranked_chunks

    def _group_chunks_to_documents(self, ranked_chunks: list[RankedChunk]) -> list[KnowledgeBaseDocumentResponse]:
        """
        Group reranked chunks back into documents.

        Documents are ordered by their highest-scoring chunk.
        Chunks within each document are ordered by relevance score (not chunk_index).
        Uses HTML content for Tyce documents when available.
        """
        if not ranked_chunks:
            return []

        docs_map: dict[str, dict] = {}
        for ranked in ranked_chunks:
            chunk = ranked.chunk
            doc_id = chunk.doc_id

            if doc_id not in docs_map:
                docs_map[doc_id] = {
                    "id": doc_id,
                    "file_path": chunk.virtual_path,
                    "file_name": Path(chunk.virtual_path).name,
                    "summary": chunk.summary or "",
                    "max_score": ranked.relevance_score,
                    "chunks": [],
                }

            # Update max score if this chunk scores higher
            if ranked.relevance_score > docs_map[doc_id]["max_score"]:
                docs_map[doc_id]["max_score"] = ranked.relevance_score

            # Use HTML content for Tyce documents, otherwise markdown
            if chunk.content:
                formatted_chunk = (
                    f"<chunk_index>{chunk.chunk_index}</chunk_index>\n"
                    f"<chunk_content>\n{chunk.content}\n</chunk_content>"
                )
                docs_map[doc_id]["chunks"].append((ranked.relevance_score, formatted_chunk))

        sorted_docs = sorted(docs_map.values(), key=lambda d: d["max_score"], reverse=True)

        documents = []
        for doc in sorted_docs:
            sorted_chunks = [chunk for _, chunk in sorted(doc["chunks"], key=lambda x: x[0], reverse=True)]
            documents.append(
                KnowledgeBaseDocumentResponse(
                    file_path=doc["file_path"],
                    id=doc["id"],
                    score=doc["max_score"],
                    file_name=doc["file_name"],
                    summary=doc["summary"],
                    chunks=sorted_chunks,
                )
            )

        return documents

    @staticmethod
    def _build_fts_query(query_text: str) -> str:
        """Build an OR-based FTS query from the search text (matches any term).

        Sanitizes input by extracting only word characters (letters, numbers, underscore)
        """
        words = query_text.split()
        sanitized_words = []
        for word in words:
            clean_word = re.sub(r"[^\w]", "", word, flags=re.UNICODE)
            if clean_word:
                sanitized_words.append(clean_word)
        return " | ".join(sanitized_words)

    def _knowledge_base_cte(self) -> str:
        return """
        SELECT *
        FROM knowledge_base_document_new
        WHERE (user_id = :user_id OR organization_id = :organization_id)
            AND ingestion_status = 'success'
            AND RIGHT(knowledge_base_document_new.virtual_path, 1) != '/'
            AND (
                cardinality(CAST(:path_prefixes AS text[])) = 0
                OR knowledge_base_document_new.virtual_path LIKE ANY (CAST(:path_prefixes AS text[]))
            )
        """

    def _semantic_chunks_cte(self) -> str:
        """Find closest chunks by cosine distance."""
        return """
        SELECT
            c.id as chunk_id,
            d.id as doc_id,
            d.virtual_path,
            ROW_NUMBER() OVER (ORDER BY c.embedding <=> :query_embedding) AS rank
        FROM chunk c
        JOIN knowledge_base_document_new d ON c.knowledge_base_document_id = d.id
        ORDER BY c.embedding <=> :query_embedding
        LIMIT :chunks_limit
        """

    def _keyword_chunks_cte(self) -> str:
        """Find best chunks by Full Text Search with OR matching (any term matches)."""
        return """
        SELECT
            c.id as chunk_id,
            d.id as doc_id,
            d.virtual_path,
            ROW_NUMBER() OVER (ORDER BY ts_rank_cd(c.fts, query) DESC) AS rank
        FROM chunk c
        JOIN knowledge_base_document_new d ON c.knowledge_base_document_id = d.id,
        to_tsquery('english', :fts_query) query
        WHERE c.fts @@ query
        ORDER BY ts_rank_cd(c.fts, query) DESC
        LIMIT :chunks_limit
        """

    def _visual_chunks_cte(self) -> str:
        """Find chunks with visual embeddings."""
        return """
        SELECT
            c.id as chunk_id,
            d.id as doc_id,
            d.virtual_path,
            ROW_NUMBER() OVER (ORDER BY c.visual_embedding <=> :query_embedding) AS rank
        FROM chunk c
        JOIN knowledge_base_document_new d ON c.knowledge_base_document_id = d.id
        WHERE c.visual_embedding IS NOT NULL
        ORDER BY c.visual_embedding <=> :query_embedding
        LIMIT :chunks_limit
        """

    def _chunk_fusion_rrf_cte(self) -> str:
        """Fuse chunks from semantic, visual, and keyword search with RRF."""
        return f"""
        SELECT
            COALESCE(s.chunk_id, v.chunk_id, k.chunk_id) as chunk_id,
            COALESCE(s.doc_id, v.doc_id, k.doc_id) as doc_id,
            COALESCE(s.virtual_path, v.virtual_path, k.virtual_path) as virtual_path,
            COALESCE(1.0 / ({self.k} + s.rank), 0.0) +
            COALESCE(1.0 / ({self.k} + v.rank), 0.0) +
            COALESCE(1.0 / ({self.k} + k.rank), 0.0) AS chunk_score
        FROM semantic_chunks s
        FULL OUTER JOIN visual_chunks v ON s.chunk_id = v.chunk_id
        FULL OUTER JOIN keyword_chunks k ON k.chunk_id = COALESCE(s.chunk_id, v.chunk_id)
        ORDER BY chunk_score DESC
        """

    def _top_documents_by_chunk_score_cte(self) -> str:
        """Get top documents by max chunk score."""
        return """
        SELECT
            doc_id,
            MAX(chunk_score) as doc_score
        FROM fused_chunks
        GROUP BY doc_id
        ORDER BY doc_score DESC
        LIMIT :final_doc_limit
        """

    def _final_select(self) -> str:
        """Select chunks from top documents, grouped by document with max score."""
        return """
        SELECT
            fc.doc_id::text as doc_id,
            fc.virtual_path,
            td.doc_score,
            d.summary,
            c.content,
            c.html_content,
            c.chunk_index
        FROM fused_chunks fc
        INNER JOIN top_documents td ON fc.doc_id = td.doc_id
        INNER JOIN knowledge_base_document_new d ON fc.doc_id = d.id
        INNER JOIN chunk c ON fc.chunk_id = c.id
        ORDER BY td.doc_score DESC, fc.doc_id, c.chunk_index
        """

    def _build_hybrid_search_query(self) -> str:
        """Build the complete hybrid search query from CTEs."""
        return f"""
        WITH knowledge_base_document_new AS ({self._knowledge_base_cte()}),
             semantic_chunks AS ({self._semantic_chunks_cte()}),
             keyword_chunks AS ({self._keyword_chunks_cte()}),
             visual_chunks AS ({self._visual_chunks_cte()}),
             fused_chunks AS ({self._chunk_fusion_rrf_cte()}),
             top_documents AS ({self._top_documents_by_chunk_score_cte()})
        {self._final_select()}
        """

    async def hybrid_search(
        self, user_id: UUID, session: AsyncSession, query: str, path_prefixes: list[str], chunks_limit: int
    ) -> list[ChunkSearchResult]:
        """
        Hybrid search that returns raw chunks for reranking.

        Returns list of ChunkSearchResult objects.
        """
        try:
            query_embedding = embed_with_retry(input=[query], input_type="search_query")[0]
        except Exception as e:
            logger.error(f"Failed to embed search query: {e}", exc_info=True)
            raise HTTPException(
                status_code=502, detail="Search service temporarily unavailable. Please try again later."
            )

        hybrid_query = text(self._build_hybrid_search_query())
        fts_query = self._build_fts_query(query)
        org = await self.get_or_create_organization(session, user_id)
        organization_id = org.id if org else None
        chunks_result = await session.execute(
            hybrid_query,
            {
                "query": query,
                "fts_query": fts_query,
                "query_embedding": query_embedding,
                "k": self.k,
                "user_id": user_id,
                "organization_id": organization_id,
                "chunks_limit": chunks_limit,
                "final_doc_limit": self.final_doc_limit,
                "path_prefixes": [(p + "%") for p in path_prefixes],
            },
        )

        chunk_rows = chunks_result.mappings().all()
        chunks = [ChunkSearchResult(**row) for row in chunk_rows]
        if not chunks:
            logger.info("No chunks found in hybrid search")
            return []

        logger.info(f"Hybrid search returned {len(chunks)} chunks from {len(set(c.doc_id for c in chunks))} documents")

        return chunks

    async def search_documents(
        self, user_id: UUID, queries: list[str], max_chunks: int, path_prefixes: list[str]
    ) -> SearchKnowledgeBaseResponse:
        """
        Multi-query search with chunk-level reranking.

        Flow:
        1) Run all queries concurrently - each with its own session
        2) Merge and deduplicate chunks by (doc_id, chunk_index)
        3) Rerank chunks with Cohere (returns top max_chunks)
        4) Group reranked chunks back into documents
        """

        async def run_single_query(query_text: str) -> list[ChunkSearchResult]:
            async with AsyncSessionLocal.begin() as session:
                return await self.hybrid_search(
                    user_id=user_id,
                    session=session,
                    query=query_text,
                    path_prefixes=path_prefixes,
                    chunks_limit=max_chunks,
                )

        all_results = await asyncio.gather(*[run_single_query(q) for q in queries])

        # Merge and deduplicate chunks by (doc_id, chunk_index)
        chunks_by_key: dict[tuple[str, int], ChunkSearchResult] = {}
        for query_chunks in all_results:
            for chunk in query_chunks:
                key = (chunk.doc_id, chunk.chunk_index)
                # Keep chunk with highest doc_score if duplicate
                if key not in chunks_by_key or chunk.doc_score > chunks_by_key[key].doc_score:
                    chunks_by_key[key] = chunk

        merged_chunks = list(chunks_by_key.values())

        if not merged_chunks:
            logger.info("No chunks found in multi-query search")
            return SearchKnowledgeBaseResponse(documents=[])

        logger.info(
            f"Multi-query search merged into {len(merged_chunks)} unique chunks "
            f"from {len(set(c.doc_id for c in merged_chunks))} documents"
        )

        # Rerank chunks with Cohere (returns top max_chunks)
        combined_query = " ".join(queries)
        reranked_chunks = self._cohere_rerank_chunks(merged_chunks, combined_query, top_n=max_chunks)

        # Group reranked chunks back into documents
        documents = self._group_chunks_to_documents(reranked_chunks)

        total_chunks = sum(len(doc.chunks) for doc in documents)
        logger.info(f"Multi-query search returning {len(documents)} documents with {total_chunks} total chunks")

        return SearchKnowledgeBaseResponse(documents=documents)

    async def list_documents(
        self,
        user_id: UUID,
        session: AsyncSession,
        sort_by: ListDocumentsSortBy | None = None,
        order: OrderDirection = OrderDirection.DESC,
        limit: int | None = 100,
        include_folders: bool = True,
        include_pending: bool = True,
        query: str | None = None,
        path: str | None = None,
        depth: int | None = 1,
        cursor: str | None = None,
        user_email: str | None = None,
    ) -> tuple[list[FileResponse], bool]:
        """Lists documents for a user with sorting, ordering, and limiting.

        Returns:
            Tuple of (documents, has_more) where has_more indicates if there are more documents to fetch.
        """
        # Determine drive type from path prefix
        is_shared_drive = path and path.startswith("shared-drives")
        is_root_level = not path  # Root level (empty/None): show all drives user can access

        # Base access control
        conditions = []

        if is_root_level:
            # Root level: include both personal AND shared drives
            # Personal documents condition
            personal_condition = (KnowledgeBaseDocumentNew.organization_id.is_(None)) & (
                KnowledgeBaseDocumentNew.user_id == user_id
            )
            conditions.append(personal_condition)

            # Shared drives condition (if user has org)
            if user_email:
                user_org = await self.get_or_create_organization(session, user_id, user_email)
                if user_org:
                    shared_condition = KnowledgeBaseDocumentNew.organization_id == user_org.id
                    conditions.append(shared_condition)

        elif is_shared_drive:
            # Shared Drives: shared drives in user's organization (organization_id IS NOT NULL)
            if not user_email:
                return [], False
            user_org = await self.get_or_create_organization(session, user_id, user_email)
            if user_org:
                conditions.append((KnowledgeBaseDocumentNew.organization_id == user_org.id))
            else:
                # User has no org (public email domain), return empty
                return [], False
        else:
            # My Documents: personal drives owned by user (organization_id IS NULL)
            conditions.append(
                (KnowledgeBaseDocumentNew.organization_id.is_(None)) & (KnowledgeBaseDocumentNew.user_id == user_id)
            )

        stmt = select(KnowledgeBaseDocumentNew).where(or_(*conditions) if len(conditions) > 1 else conditions[0])

        # Only apply path filtering if path is provided and not at root level
        if path and not is_root_level:
            stmt = stmt.where(KnowledgeBaseDocumentNew.virtual_path.regexp_match(f"^{re.escape(str(Path(path)))}/"))
            if depth:
                depth += path.count("/")

        if query:
            stmt = stmt.where(
                KnowledgeBaseDocumentNew.virtual_path.regexp_match(f"[^/]*{re.escape(query)}[^/]*/?$", "i")
            )

        if not include_folders:
            stmt = stmt.where(KnowledgeBaseDocumentNew.is_folder == False)

        if not include_pending:
            stmt = stmt.where(KnowledgeBaseDocumentNew.ingestion_status == IngestionStatus.success)

        def get_depth():
            return func.length(KnowledgeBaseDocumentNew.virtual_path) - func.length(
                func.replace(KnowledgeBaseDocumentNew.virtual_path, "/", "")
            )

        if depth:
            stmt = stmt.where(
                case(
                    (KnowledgeBaseDocumentNew.virtual_path.regexp_match("/$"), get_depth() - 1 == depth),
                    else_=get_depth() == depth,
                )
            )

        # Determine sort column
        sort_column = None
        if sort_by:
            if sort_by == ListDocumentsSortBy.LAST_OPENED_AT:
                stmt = stmt.where(KnowledgeBaseDocumentNew.last_opened_at != None)
                sort_column = KnowledgeBaseDocumentNew.last_opened_at
            elif sort_by == ListDocumentsSortBy.FILE_NAME:
                sort_column = KnowledgeBaseDocumentNew.virtual_path
            elif sort_by == ListDocumentsSortBy.MOST_RECENT:
                sort_column = func.greatest(
                    KnowledgeBaseDocumentNew.last_opened_at,
                    KnowledgeBaseDocumentNew.updated_at,
                    KnowledgeBaseDocumentNew.created_at,
                )
            elif sort_by == ListDocumentsSortBy.UPDATED_AT:
                sort_column = KnowledgeBaseDocumentNew.updated_at
            elif sort_by == ListDocumentsSortBy.CREATED_AT:
                sort_column = KnowledgeBaseDocumentNew.created_at
            else:
                sort_column = getattr(KnowledgeBaseDocumentNew, sort_by.value, KnowledgeBaseDocumentNew.updated_at)
        else:
            # Default to updated_at for most recent first
            sort_column = KnowledgeBaseDocumentNew.updated_at

        # Apply sorting
        if order == OrderDirection.DESC:
            stmt = stmt.order_by(desc(sort_column))
        else:
            stmt = stmt.order_by(asc(sort_column))

        # Apply cursor-based pagination
        if cursor is not None:
            # Parse cursor based on sort_by type
            if sort_by == ListDocumentsSortBy.FILE_NAME:
                # For FILE_NAME sorting, cursor is a string (virtual_path)
                cursor_value = cursor
            else:
                # For datetime-based sorting
                try:
                    cursor_str = cursor.replace("Z", "+00:00")
                    cursor_value = datetime.fromisoformat(cursor_str)
                except (ValueError, AttributeError):
                    raise ValueError(
                        f"Cursor must be a valid ISO 8601 datetime string when sorting by {sort_by}. "
                        f"Received: {cursor}"
                    )

            if order == OrderDirection.DESC:
                # For DESC, get items where sort_column < cursor
                if sort_by == ListDocumentsSortBy.MOST_RECENT:
                    stmt = stmt.where(
                        func.greatest(
                            KnowledgeBaseDocumentNew.last_opened_at,
                            KnowledgeBaseDocumentNew.updated_at,
                            KnowledgeBaseDocumentNew.created_at,
                        )
                        < cursor_value
                    )
                else:
                    stmt = stmt.where(sort_column < cursor_value)
            else:
                # For ASC, get items where sort_column > cursor
                if sort_by == ListDocumentsSortBy.MOST_RECENT:
                    stmt = stmt.where(
                        func.greatest(
                            KnowledgeBaseDocumentNew.last_opened_at,
                            KnowledgeBaseDocumentNew.updated_at,
                            KnowledgeBaseDocumentNew.created_at,
                        )
                        > cursor_value
                    )
                else:
                    stmt = stmt.where(sort_column > cursor_value)

        # Fetch limit + 1 to check if there are more items
        effective_limit = limit or 100
        fetch_limit = effective_limit + 1
        stmt = stmt.limit(fetch_limit)

        result = await session.execute(stmt)
        documents_orm = list(result.scalars().all())

        # Check if there are more items
        has_more = len(documents_orm) > effective_limit
        if has_more:
            documents_orm = documents_orm[:effective_limit]

        # Convert ORM objects to Pydantic models with derived file_name
        documents: list[FileResponse] = []
        for doc in documents_orm:
            # Derive file_name from virtual_path using pathlib
            file_name = Path(doc.virtual_path.rstrip("/")).name
            documents.append(
                FileResponse(
                    id=str(doc.id),
                    name=file_name,
                    path=doc.virtual_path,
                    size=doc.file_size,
                    isFolder=doc.is_folder,
                    ingestionStatus=doc.ingestion_status.value if doc.ingestion_status else None,
                    createdAt=doc.created_at,
                    updatedAt=doc.updated_at,
                    lastOpenedAt=doc.last_opened_at,
                    isLongDocument=doc.is_long_document if not doc.is_folder else False,
                )
            )

        return documents, has_more

    async def list_by_path(
        self,
        user_id: UUID,
        session: AsyncSession,
        path: str,
        include_folders: bool = True,
        depth: int = 1,
        user_email: str | None = None,
    ) -> list[FileResponse]:
        """Lists files and folders in a specific path (non-recursive)."""

        query_path = Path(path)

        access_condition = await self._build_access_condition(session, user_id, user_email)
        stmt = select(KnowledgeBaseDocumentNew).where(access_condition)

        # Filter documents that are children of this path
        stmt = stmt.where(KnowledgeBaseDocumentNew.virtual_path.startswith(f"{query_path}/"))

        if not include_folders:
            stmt = stmt.where(KnowledgeBaseDocumentNew.is_folder == False)

        result = await session.execute(stmt)
        documents = result.scalars().all()

        items: list[FileResponse] = []
        for doc in documents:
            doc_path = Path(doc.virtual_path.rstrip("/"))

            if doc_path == query_path:
                continue

            if depth != 0:
                try:
                    relative_path = doc_path.relative_to(query_path)
                    if len(relative_path.parts) > depth:
                        continue  # Skip nested items
                    item_name = str(relative_path)
                except ValueError:
                    continue  # doc_path is not under query_path
            else:
                item_name = doc_path.name

            items.append(
                FileResponse(
                    name=item_name,
                    path=doc.virtual_path,
                    id=str(doc.id),
                    size=doc.file_size,
                    isFolder=doc.is_folder,
                    ingestionStatus=doc.ingestion_status.value if doc.ingestion_status else None,
                    createdAt=doc.created_at,
                    updatedAt=doc.updated_at,
                    lastOpenedAt=doc.last_opened_at,
                    isLongDocument=doc.is_long_document if not doc.is_folder else False,
                )
            )

        return items

    def _build_tree_string(self, folder_path: str, documents: list[FileResponse]) -> str:
        """
        Build a tree-like string representation from a list of FileResponse items.

        Example output:
            Sales/
            ├── Q1/
            │   ├── Contract.pdf
            │   └── Proposal.docx
            └── Overview.pdf
        """
        if not documents:
            return ""

        root = Path(folder_path.rstrip("/"))
        root_name = root.name or folder_path.rstrip("/")

        # Build a nested dict structure for the tree
        tree: dict = {}
        for doc in documents:
            doc_path = Path(doc.path.rstrip("/"))
            try:
                relative = doc_path.relative_to(root)
            except ValueError:
                continue

            parts = list(relative.parts)
            current = tree
            for i, part in enumerate(parts):
                is_last_part = i == len(parts) - 1
                if part not in current:
                    current[part] = {"_is_folder": doc.isFolder if is_last_part else True, "_children": {}}
                current = current[part]["_children"]

        # Render the tree structure
        lines = [f"{root_name}/"]

        def render_level(node: dict, prefix: str = "") -> None:
            items = sorted(node.items(), key=lambda x: (not x[1].get("_is_folder", False), x[0].lower()))
            for i, (name, data) in enumerate(items):
                is_last = i == len(items) - 1
                connector = "└── " if is_last else "├── "
                display_name = f"{name}/" if data.get("_is_folder") and data["_children"] else name
                if data.get("_is_folder") and not data["_children"]:
                    display_name = f"{name}/"
                lines.append(f"{prefix}{connector}{display_name}")

                if data["_children"]:
                    new_prefix = prefix + ("    " if is_last else "│   ")
                    render_level(data["_children"], new_prefix)

        render_level(tree)
        return "\n".join(lines)

    async def get_folder_context(
        self,
        user_id: UUID,
        session: AsyncSession,
        folder_path: str,
        user_email: str | None = None,
        depth: int = 2,
        limit: int = 40,
    ) -> dict:
        """
        Get lightweight folder context for the agent.
        Uses most recent files with limited depth - scalable to large folders.

        Returns:
            {
                "path": "documents/Sales/",
                "stats": "12 files, 3 folders (5 PDF, 4 DOCX, 3 XLSX)",
                "tree": "Sales/\n├── Q1/\n│   └── Report.pdf\n..."
            }
        """
        # Ensure path ends with / for consistent matching
        if not folder_path.endswith("/"):
            folder_path += "/"

        # Fetch most recent files with limited depth
        documents, has_more = await self.list_documents(
            user_id=user_id,
            session=session,
            sort_by=ListDocumentsSortBy.MOST_RECENT,
            order=OrderDirection.DESC,
            limit=limit,
            include_folders=True,
            include_pending=True,
            path=folder_path,
            depth=depth,
            user_email=user_email,
        )

        # Build stats from fetched items
        files = [d for d in documents if not d.isFolder]
        folders = [d for d in documents if d.isFolder]

        file_types: dict[str, int] = {}
        for f in files:
            ext = Path(f.name).suffix.lower().lstrip(".") or "other"
            file_types[ext] = file_types.get(ext, 0) + 1

        # Format stats string
        file_count = f"{len(files)}+" if has_more else str(len(files))
        stats_str = f"{file_count} files, {len(folders)} folders"
        if file_types:
            # Show top 4 file types sorted by count
            types_sorted = sorted(file_types.items(), key=lambda x: -x[1])[:4]
            types_str = ", ".join(f"{count} {ext.upper()}" for ext, count in types_sorted)
            stats_str += f" ({types_str})"

        # Build tree string
        tree_str = self._build_tree_string(folder_path, documents)
        if has_more:
            tree_str += f"\n... (showing {limit} most recent, folder may contain more)"

        return {
            "path": folder_path,
            "stats": stats_str,
            "tree": tree_str,
        }

    async def rename_document_or_folder(
        self,
        session: AsyncSession,
        user_id: UUID,
        document_id: str,
        new_virtual_path: str,
        user_email: str | None = None,
    ):
        """
        Updates the virtual_path, organization_id, and user_id in the database when moving documents/folders.
        S3 key stays the same since it's based on document ID.

        Handles cross-drive moves (Personal <-> Shared Drives):
        - Personal → Shared: Sets organization_id, keeps original user_id as owner for audit trail
        - Shared → Personal: Removes organization_id, transfers ownership to current user (sets user_id)
        """
        # 1. First, get the document to check if it exists and get current info
        access_condition = await self._build_access_condition(session, user_id, user_email)
        query = select(KnowledgeBaseDocumentNew).where(KnowledgeBaseDocumentNew.id == document_id, access_condition)
        document = await session.scalar(query)

        if not document:
            raise HTTPException(status_code=404, detail="Document not found.")

        # 2. Validate the new virtual path
        if document.is_folder:
            # For folders, ensure the new path ends with "/"
            if not new_virtual_path.endswith("/"):
                new_virtual_path += "/"
        else:
            # For files, validate filename is present
            new_filename = Path(new_virtual_path).name
            if not new_filename or not Path(new_filename).stem:
                raise HTTPException(status_code=400, detail="New path must include a filename.")

        # 3. Determine if moving between drives and calculate new organization_id and user_id
        old_path = document.virtual_path
        is_old_shared = old_path.startswith("shared-drives/")
        is_new_shared = new_virtual_path.startswith("shared-drives/")

        new_organization_id = document.organization_id  # Default: keep existing org_id
        new_user_id = document.user_id  # Default: keep existing user_id

        # Cross-drive move detected
        if is_old_shared != is_new_shared:
            if is_new_shared:
                # Moving from Personal to Shared: set organization_id
                # Keep user_id as original owner for audit trail
                if not user_email:
                    raise HTTPException(
                        status_code=400, detail="User email is required to move documents to shared drives."
                    )
                org = await self.get_or_create_organization(session, user_id, user_email)
                if not org:
                    raise HTTPException(
                        status_code=400,
                        detail="Cannot move to shared drives. Your email domain does not support shared drives (public email domains like gmail.com are not allowed).",
                    )
                new_organization_id = org.id
                logger.info(f"Moving document {document_id} from Personal to Shared (org_id: {org.id})")
            else:
                # Moving from Shared to Personal: remove organization_id and transfer ownership to current user
                # This is important because personal files are accessed by user_id
                new_organization_id = None
                new_user_id = user_id
                logger.info(
                    f"Moving document {document_id} from Shared to Personal (removing org_id, new owner: {user_id})"
                )

        try:
            if document.is_folder:
                # For folders, we need to update the folder itself AND all documents inside it
                old_folder_path = document.virtual_path

                # Ensure the old folder path ends with "/" for proper matching
                if not old_folder_path.endswith("/"):
                    old_folder_path += "/"

                # Update the folder record
                stmt_update_folder = (
                    update(KnowledgeBaseDocumentNew)
                    .where(KnowledgeBaseDocumentNew.id == document_id)
                    .values(
                        virtual_path=new_virtual_path,
                        organization_id=new_organization_id,
                        user_id=new_user_id,
                        updated_at=datetime.now(),
                    )
                )
                folder_result = await session.execute(stmt_update_folder)

                if folder_result.rowcount == 0:
                    raise HTTPException(status_code=404, detail="Failed to update folder in database.")

                # Update all documents inside this folder
                stmt_update_children = (
                    update(KnowledgeBaseDocumentNew)
                    .where(
                        access_condition,
                        KnowledgeBaseDocumentNew.virtual_path.startswith(old_folder_path),
                        KnowledgeBaseDocumentNew.id != document_id,
                    )
                    .values(
                        virtual_path=func.concat(
                            new_virtual_path,
                            func.substring(KnowledgeBaseDocumentNew.virtual_path, len(old_folder_path) + 1),
                        ),
                        organization_id=new_organization_id,
                        user_id=new_user_id,
                        updated_at=datetime.now(),
                    )
                )
                children_result = await session.execute(stmt_update_children)

                logger.info(
                    f"Successfully renamed folder {document_id} from '{old_folder_path}' to '{new_virtual_path}' "
                    f"(org_id: {new_organization_id}, user_id: {new_user_id}) and updated {children_result.rowcount} child documents"
                )
            else:
                # For files, just update the single record
                stmt_update = (
                    update(KnowledgeBaseDocumentNew)
                    .where(KnowledgeBaseDocumentNew.id == document_id)
                    .values(
                        virtual_path=new_virtual_path,
                        organization_id=new_organization_id,
                        user_id=new_user_id,
                        updated_at=datetime.now(),
                    )
                )
                update_result = await session.execute(stmt_update)

                if update_result.rowcount == 0:
                    raise HTTPException(status_code=404, detail="Failed to update document in database.")

                logger.info(
                    f"Successfully renamed document {document_id} from '{document.virtual_path}' to '{new_virtual_path}' "
                    f"(org_id: {new_organization_id}, user_id: {new_user_id})"
                )

        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Unexpected error during rename for document {document_id}: {e}", exc_info=True)
            raise HTTPException(status_code=500, detail="Failed to rename document due to an internal error.")

    async def download_documents(
        self, user_id: UUID, session: AsyncSession, document_ids: list[str], user_email: str | None = None
    ) -> tuple[bytes, str, str | None]:
        """
        Download one or more documents by their IDs.
        Returns: (file_content, content_type, filename) for single file or (zip_content, "application/zip", "download.zip") for multiple files
        """
        if not document_ids:
            raise HTTPException(status_code=400, detail="No document IDs provided")

        access_condition = await self._build_access_condition(session, user_id, user_email)
        query = select(KnowledgeBaseDocumentNew).where(
            access_condition,
            KnowledgeBaseDocumentNew.id.in_(document_ids),
            KnowledgeBaseDocumentNew.is_folder == False,
        )
        result = await session.execute(query)
        documents = result.scalars().all()

        if not documents:
            raise HTTPException(status_code=404, detail="No documents found with the provided IDs")

        # Check if all requested documents were found
        found_ids = {str(doc.id) for doc in documents}
        missing_ids = set(document_ids) - found_ids
        if missing_ids:
            logger.error(f"Some documents not found: [{', '.join(missing_ids)}]")

        if len(documents) == 1:
            doc = documents[0]
            try:
                if not doc.s3_key:
                    raise HTTPException(status_code=404, detail="Document not found.")
                file_obj = bucket.Object(doc.s3_key)
                s3_response = file_obj.get()
                file_content = s3_response["Body"].read()
                content_type = s3_response.get("ContentType", "application/octet-stream")
                filename = Path(doc.virtual_path).name

                return file_content, content_type, filename
            except Exception as e:
                logger.error(f"Error downloading document {doc.id}: {str(e)}", exc_info=True)
                raise HTTPException(status_code=500, detail=f"Failed to download document: {str(e)}")

        # Multiple files - create ZIP archive
        buffer = io.BytesIO()
        with zipfile.ZipFile(buffer, mode="w") as archive:
            for doc in documents:
                if not doc.s3_key:
                    continue
                try:
                    file_obj = bucket.Object(doc.s3_key)
                    s3_response = file_obj.get()
                    file_content = s3_response["Body"].read()
                    filename = Path(doc.virtual_path).name
                    archive.writestr(filename, file_content)
                except Exception as e:
                    logger.error(f"Error adding document {doc.id} to ZIP: {str(e)}", exc_info=True)
                    continue

        return buffer.getvalue(), "application/zip", "download.zip"

    async def extract_pdf_pages(self, s3_key: str, page_indices: list[int]) -> bytes | None:
        """
        Extract specific pages from a PDF document based on page indices.

        Args:
            s3_key: S3 key of the PDF document
            page_indices: List of page indices (0-indexed, where 0 = page 1)

        Returns:
            PDF bytes containing only the specified pages, or None if not a PDF or extraction fails
        """
        if not page_indices:
            return None

        if not s3_key.endswith(".pdf"):
            logger.info(f"S3 key {s3_key} is not a PDF")
            return None

        try:
            file_obj = bucket.Object(s3_key)
            s3_response = file_obj.get()
            pdf_bytes = s3_response["Body"].read()

            input_pdf = PdfReader(BytesIO(pdf_bytes))
            total_pages = len(input_pdf.pages)

            output_pdf = PdfWriter()

            unique_indices = sorted(set(page_indices))

            for page_index in unique_indices:
                if 0 <= page_index < total_pages:
                    output_pdf.add_page(input_pdf.pages[page_index])
                else:
                    logger.warning(
                        f"Page index {page_index} out of range for PDF {s3_key} " f"(total pages: {total_pages})"
                    )

            if len(output_pdf.pages) == 0:
                logger.warning(f"No valid pages extracted for PDF {s3_key}")
                return None

            output_buffer = BytesIO()
            output_pdf.write(output_buffer)
            output_buffer.seek(0)
            result_bytes = output_buffer.read()

            logger.info(
                f"Extracted {len(output_pdf.pages)} pages from PDF {s3_key} " f"(page_indices: {unique_indices})"
            )
            return result_bytes

        except Exception as e:
            logger.error(f"Error extracting PDF pages for {s3_key}: {str(e)}", exc_info=True)
            return None
