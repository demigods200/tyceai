import asyncio
import io
import logging
import time
import zipfile
from datetime import datetime, timedelta
from io import BytesIO
from pathlib import Path
from uuid import UUID

import boto3
import numpy as np
import sentry_sdk
from botocore.exceptions import ClientError
from fastapi import HTTPException, UploadFile
from jinja2 import Template
from litellm import embedding
from openai import OpenAI
from pypdf import PdfReader
from sqlalchemy import asc, delete, desc, func, select, text, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from config import settings
from db.models import Chunk, EmbeddingChunk, IngestionStatus, KnowledgeBaseDocument, KnowledgeBaseDocumentNew
from db.session import get_db_session
from models.knowledge_base_document import (
    DocumentListItemResponse,
    DocumentListItemResponseV2,
    ListByPathItemResponse,
    ListDocumentsResponse,
    ListDocumentsResponseV2,
    ListDocumentsSortBy,
    OrderDirection,
    RankedDocuments,
    SearchKnowledgeBaseRequest,
    SearchKnowledgeBaseResponse,
    SearchKnowledgeBaseResponseV2,
)
from models.s3 import S3Folder
from scheduler import scheduler
from services.file_extraction_service import FileExtraction
from utils.constants import EMBEDDING_DIMENSION, MAX_COHERE_BATCH_SIZE
from utils.documents import extract_images, extract_text_from_pdf, image_bytes_to_base64_uri
from utils.s3 import bucket

logger = logging.getLogger(__name__)


class KnowledgeBaseService:
    def __init__(
        self,
        file_extraction: FileExtraction | None = None,
        k: int = 60,
        chunks_limit: int = 50,
    ):
        if not file_extraction:
            file_extraction = FileExtraction()
        self.file_extraction = file_extraction
        self.k = k  # smoothing factor for hybrid search
        self.chunks_limit = chunks_limit  # number of chunks to fetch from semantic and keyword search methods
        self.openai_client = OpenAI(api_key=settings.OPENAI_API_KEY)

    def _embed_with_retry(self, max_retries: int = 1, base_delay: float = 2.0, **embed_kwargs) -> list[np.ndarray]:
        """
        Helper method to call litellm embed API with retry logic.
        Args:
            max_retries: Maximum number of retry attempts
            base_delay: Base delay in seconds between retries (will be exponentially increased)
            **embed_kwargs: Arguments to pass to litellm.embedding()
        """
        # TODO we should have a "retry" queue later for retry ingestion jobs
        last_exception = None

        for attempt in range(max_retries + 1):
            try:
                response = embedding(
                    model="cohere/embed-v4.0",
                    encoding_format="float",
                    dimensions=EMBEDDING_DIMENSION,
                    timeout=10,  # seconds
                    **embed_kwargs,
                )
                return [np.array(item["embedding"]) for item in response["data"]]
            except Exception as e:
                last_exception = e

                if attempt < max_retries:
                    # Calculate delay with exponential backoff
                    delay = base_delay * (2**attempt)
                    logger.warning(
                        f"LiteLLM embedding API failed (attempt {attempt + 1}/{max_retries + 1}): {e}. "
                        + f"Retrying in {delay} seconds..."
                    )
                    time.sleep(delay)
                else:
                    logger.error(f"LiteLLM embedding API failed after {max_retries + 1} attempts: {e}", exc_info=True)

        raise Exception(f"LiteLLM embedding API failed after {max_retries + 1} attempts. Last error: {last_exception}")

    async def upload_and_ingest_document(self, user_id: UUID, force: bool, path: str, file: UploadFile) -> str:
        """Upload a document to S3 and ingest it into the knowledge base."""

        if not file.filename:
            raise HTTPException(status_code=400, detail="File must have a filename.")

        if not S3Folder.validate_extension(file.filename, S3Folder.DOCUMENTS):
            allowed = S3Folder.get_extensions(S3Folder.DOCUMENTS)
            raise HTTPException(status_code=400, detail=f"Invalid file extension. Allowed: {', '.join(allowed)}.")

        if file.filename.endswith(".pdf"):
            reader = PdfReader(file.file)
            num_pages = len(reader.pages)
            if num_pages > MAX_COHERE_BATCH_SIZE:
                raise HTTPException(
                    status_code=400, detail=f"We only support PDFs up to {MAX_COHERE_BATCH_SIZE} pages."
                )
            file.file.seek(0)

        try:
            # The file pointer is reset once its read, so we keep a copy of the file content in memory as we need it twice
            file_content = await file.read()

            # 1. Upload to S3
            s3_client = boto3.client(
                "s3",
                aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
                aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
                region_name=settings.AWS_REGION,
                endpoint_url=settings.s3_endpoint,
            )

            s3_key = "/".join([str(user_id), path, file.filename])
            try:
                _ = s3_client.head_object(Bucket=settings.s3_bucket_name, Key=s3_key)
                is_old = True
            except (s3_client.exceptions.NoSuchKey, s3_client.exceptions.ClientError):
                is_old = False

            unique_key = s3_key
            if is_old and not force:
                file_path, ext = s3_key.rsplit(".", 1)
                counter = 0
                while True:
                    counter += 1
                    unique_key = f"{file_path} ({counter}).{ext}"
                    try:
                        _ = s3_client.head_object(Bucket=settings.s3_bucket_name, Key=unique_key)
                    except (s3_client.exceptions.NoSuchKey, s3_client.exceptions.ClientError):
                        break

            try:
                s3_client.upload_fileobj(BytesIO(file_content), settings.s3_bucket_name, unique_key)
            except ClientError as e:
                error_code = e.response.get("Error", {}).get("Code", "Unknown")
                if error_code == "NoSuchBucket":
                    raise HTTPException(status_code=503, detail="S3 bucket not found")
                elif error_code in ["InvalidAccessKeyId", "SignatureDoesNotMatch"]:
                    raise HTTPException(status_code=503, detail="Invalid S3 credentials")
                else:
                    raise HTTPException(status_code=500, detail=f"Failed to upload to S3: {str(e)}")

            file_copy = UploadFile(filename=file.filename, file=BytesIO(file_content))

            job_id = f"{unique_key}-ingestion"
            if scheduler.get_job(job_id):
                scheduler.remove_job(job_id)

            next_run_time = datetime.now() + timedelta(seconds=5)
            if is_old:
                next_run_time = datetime.now() + timedelta(minutes=1)

            job = scheduler.add_job(
                ingest_document_job,
                args=(file_copy, unique_key),
                id=job_id,
                next_run_time=next_run_time,
            )
            logger.warning(f"triggered job at {datetime.now()}")
            return "/".join(unique_key.split("/")[1:])
        except Exception as e:
            # Handle any other unexpected errors
            logger.error(e, exc_info=True)
            raise HTTPException(status_code=500, detail=f"Unexpected error during upload: {str(e)}")

    async def _save_document_with_tsvector(self, s3_key: str, file_name: str, text_content: str) -> int:
        """Save document metadata with computed FTS to the database."""
        async with get_db_session() as session:
            # Compute TSVECTOR for full document
            # TODO: extend to multi-lingual support
            fts_result = await session.execute(
                text("SELECT to_tsvector('english', :content)"), {"content": text_content}
            )
            computed_fts = fts_result.scalar()

            document_stmt = insert(KnowledgeBaseDocument).values(
                file_path=s3_key,
                file_name=file_name,
                fts=computed_fts,
            )

            document_stmt = document_stmt.on_conflict_do_update(
                index_elements=[KnowledgeBaseDocument.file_path],
                # added updated_at manually because onupdate values don't work with ON CONFLICT DO UPDATE
                set_=dict(
                    file_name=document_stmt.excluded.file_name,
                    fts=document_stmt.excluded.fts,
                    updated_at=datetime.now(),
                ),
            ).returning(KnowledgeBaseDocument.id)

            result = await session.execute(document_stmt)
            document_id = result.scalar()

            if not document_id:
                raise HTTPException(status_code=500, detail="Failed to save document metadata")

            logger.info(f"Document metadata saved for {s3_key}, document_id: {document_id}")
            return document_id

    async def _save_chunks(self, document_id: int, contents: list[str | None], embeddings: list[np.ndarray]) -> None:
        async with get_db_session() as session:
            try:
                # Delete existing chunks for this document and then insert new chunks
                await session.execute(
                    delete(EmbeddingChunk).where(EmbeddingChunk.knowledge_base_document_id == document_id)
                )

                if contents and embeddings:
                    chunk_rows = [
                        {
                            "knowledge_base_document_id": document_id,
                            "content": content_chunk,  # This can now be None for PDFs
                            "embedding": embedding_chunk,
                            "chunk_index": i,
                        }
                        for i, (content_chunk, embedding_chunk) in enumerate(zip(contents, embeddings))
                    ]

                    await session.execute(insert(EmbeddingChunk).values(chunk_rows))

            except Exception as e:
                logger.error(f"Failed to ingest chunks for document_id {document_id}: {e}", exc_info=True)
                raise
                # TODO: Retry chunks later

    async def ingest_document(self, file: UploadFile, s3_key: str) -> None:
        """Process and ingest a document into the knowledge base."""
        file_ext = Path(file.filename).suffix.lower()

        try:
            if file_ext == ".pdf":  # as images
                extracted_contents = await extract_images(file)
                base64_urls = [image_bytes_to_base64_uri(image_bytes) for image_bytes in extracted_contents]
                embeddings = self._embed_with_retry(input=base64_urls, input_type="image")

                text_content = await extract_text_from_pdf(file)
                # For PDFs, we don't save the base64 content in chunks since we don't use it in search
                splitted_chunks = [None] * len(embeddings)
            else:  # as markdown
                extracted_markdown = await self.file_extraction.extract_markdown_from_file(file)
                extracted_markdown = f"# {file.filename}\n\n{extracted_markdown}"
                splitted_chunks = await self.file_extraction.split_into_chunks(extracted_markdown)
                splitted_chunks = splitted_chunks[:MAX_COHERE_BATCH_SIZE]  # TODO: remove this to allow all chunks
                embeddings = self._embed_with_retry(input=splitted_chunks, input_type="search_document")
                text_content = extracted_markdown

            document_id = await self._save_document_with_tsvector(s3_key, file.filename, text_content)
            if not document_id:
                logger.error(f"Invalid document_id: {document_id} - cannot save chunks")
                return
            await self._save_chunks(document_id, splitted_chunks, embeddings)

        except Exception as e:
            logger.error(f"Failed to ingest document {s3_key}: {e}", exc_info=True)
            raise

    async def upload_and_ingest_document_new(
        self, document_id: str | None, user_id: UUID, folder_path: str, file: UploadFile
    ) -> tuple[str, str]:
        """Upload a document to S3 and save metadata to database atomically, then schedule ingestion job."""

        if not file.filename:
            raise HTTPException(status_code=400, detail="File must have a filename.")

        # In case folder upload (webkitdirectory) the filename is a full path
        actual_filename = Path(file.filename).name

        if not S3Folder.validate_extension(actual_filename, S3Folder.DOCUMENTS):
            allowed = S3Folder.get_extensions(S3Folder.DOCUMENTS)
            raise HTTPException(status_code=400, detail=f"Invalid file extension. Allowed: {', '.join(allowed)}.")

        if actual_filename.endswith(".pdf"):
            reader = PdfReader(file.file)
            num_pages = len(reader.pages)
            if num_pages > MAX_COHERE_BATCH_SIZE:
                raise HTTPException(
                    status_code=400, detail=f"We only support PDFs up to {MAX_COHERE_BATCH_SIZE} pages."
                )
            file.file.seek(0)

        try:
            # The file pointer is reset once its read, so we keep a copy of the file content in memory as we need it twice
            file_content = await file.read()

            # 1. Set virtual path (user-facing path, can have duplicates)
            virtual_path = str(Path(folder_path) / actual_filename)

            # 2. Use a single transaction for both database and S3 operations
            async with get_db_session() as session:
                # Ensure parent folders exist in the database
                await self._create_folders_recursive(session, user_id, folder_path)

                # Save document metadata (but don't commit yet)
                created_document_id, s3_key = await self._save_document_new(
                    session, document_id, user_id, virtual_path, folder_path
                )

                try:
                    # Upload to S3 - if this fails, the transaction will auto-rollback
                    bucket.put_object(Key=s3_key, Body=file_content)
                except ClientError as e:
                    # Let the transaction auto-rollback by re-raising the exception
                    error_code = e.response.get("Error", {}).get("Code", "Unknown")
                    if error_code == "NoSuchBucket":
                        raise HTTPException(status_code=503, detail="S3 bucket not found")
                    elif error_code in ["InvalidAccessKeyId", "SignatureDoesNotMatch"]:
                        raise HTTPException(status_code=503, detail="Invalid S3 credentials")
                    else:
                        raise HTTPException(status_code=500, detail=f"Failed to upload to S3: {str(e)}")

                # If we reach here, both operations succeeded - transaction will auto-commit

            # 3. Only after both DB and S3 operations succeed, schedule the background job
            file_copy = UploadFile(filename=actual_filename, file=BytesIO(file_content))

            job_id = f"{s3_key}-ingestion"
            if scheduler.get_job(job_id):
                scheduler.remove_job(job_id)

            next_run_time = datetime.now() + timedelta(seconds=2)

            job = scheduler.add_job(
                ingest_document_job_new,
                args=(created_document_id, file_copy),
                id=job_id,
                next_run_time=next_run_time,
            )
            logger.warning(f"triggered job at {datetime.now()}")
            return created_document_id, virtual_path  # Return the user-facing path
        except HTTPException:
            raise
        except Exception as e:
            # Handle any other unexpected errors
            logger.error(e, exc_info=True)
            raise HTTPException(status_code=500, detail=f"Unexpected error during upload: {str(e)}")

    async def _save_document_new(
        self, session: AsyncSession, document_id: str | None, user_id: UUID, virtual_path: str, folder_path: str
    ) -> tuple[str, str]:
        """Save document metadata to the new knowledge base document table and return document_id and s3_key."""
        if document_id:
            s3_key = f"{S3Folder.DOCUMENTS.value}/{document_id}"
            document_stmt = insert(KnowledgeBaseDocumentNew).values(
                id=document_id,  # Explicitly set the ID
                user_id=user_id,
                virtual_path=virtual_path,
                s3_key=s3_key,
                ingestion_status=IngestionStatus.pending,
            )

            document_stmt = document_stmt.on_conflict_do_update(
                index_elements=[KnowledgeBaseDocumentNew.id],  # Conflict on primary key
                set_=dict(
                    s3_key=document_stmt.excluded.s3_key,
                    virtual_path=document_stmt.excluded.virtual_path,
                    ingestion_status=IngestionStatus.pending,
                    updated_at=datetime.now(),
                ),
            ).returning(KnowledgeBaseDocumentNew.id)

            result = await session.execute(document_stmt)
            created_document_id = result.scalar()
        else:
            # For new documents, first insert to get auto-generated ID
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
            created_document_id = result.scalar()

            # Update the record with the actual S3 key
            s3_key = f"{S3Folder.DOCUMENTS.value}/{created_document_id}"
            await session.execute(
                update(KnowledgeBaseDocumentNew)
                .where(KnowledgeBaseDocumentNew.id == created_document_id)
                .values(s3_key=s3_key)
            )

        if not created_document_id:
            raise HTTPException(status_code=500, detail="Failed to save document metadata")

        logger.info(f"Document metadata saved with document_id: {created_document_id}, s3_key: {s3_key}")
        return str(created_document_id), s3_key

    async def _save_chunks_new(
        self, document_id: str, contents: list[str | None], embeddings: list[np.ndarray]
    ) -> None:
        """Save document chunks with embeddings and FTS to the new chunk table."""
        async with get_db_session() as session:
            try:
                # Delete existing chunks for this document
                await session.execute(delete(Chunk).where(Chunk.knowledge_base_document_id == document_id))

                if contents and embeddings:
                    chunk_rows = []
                    for i, (content_chunk, embedding_chunk) in enumerate(zip(contents, embeddings)):
                        # Compute FTS for each chunk if content exists
                        fts_value = None
                        if content_chunk:
                            fts_result = await session.execute(
                                text("SELECT to_tsvector('english', :content)"), {"content": content_chunk}
                            )
                            fts_value = fts_result.scalar()

                        chunk_rows.append(
                            {
                                "knowledge_base_document_id": document_id,
                                "content": content_chunk,
                                "fts": fts_value,
                                "embedding": embedding_chunk,
                                "chunk_index": i,
                            }
                        )

                    await session.execute(insert(Chunk).values(chunk_rows))

                # Update document status to success
                await session.execute(
                    update(KnowledgeBaseDocumentNew)
                    .where(KnowledgeBaseDocumentNew.id == document_id)
                    .values(ingestion_status=IngestionStatus.success)
                )

            except Exception as e:
                logger.error(f"Failed to ingest chunks for document_id {document_id}: {e}", exc_info=True)
                await session.execute(
                    update(KnowledgeBaseDocumentNew)
                    .where(KnowledgeBaseDocumentNew.id == document_id)
                    .values(ingestion_status=IngestionStatus.failed)
                )
                raise

    async def ingest_document_new(self, document_id: str, file: UploadFile) -> None:
        """Process and ingest a document into the new knowledge base architecture.
        The document metadata should already exist in the database."""
        file_ext = Path(file.filename).suffix.lower()

        try:
            # Update document status to ingesting
            async with get_db_session() as session:
                await session.execute(
                    update(KnowledgeBaseDocumentNew)
                    .where(KnowledgeBaseDocumentNew.id == document_id)
                    .values(ingestion_status=IngestionStatus.ingesting)
                )
                await session.commit()

            if file_ext == ".pdf":  # as images
                extracted_contents = await extract_images(file)
                base64_urls = [image_bytes_to_base64_uri(image_bytes) for image_bytes in extracted_contents]
                embeddings = self._embed_with_retry(input=base64_urls, input_type="image")
                splitted_chunks = []
                for i in range(len(extracted_contents)):
                    page_text = await extract_text_from_pdf(file, page_numbers=[i])
                    splitted_chunks.append(page_text)
            else:  # as markdown
                extracted_markdown = await self.file_extraction.extract_markdown_from_file(file)
                extracted_markdown = f"# {file.filename}\n\n{extracted_markdown}"
                splitted_chunks = await self.file_extraction.split_into_chunks(extracted_markdown)
                splitted_chunks = splitted_chunks[:MAX_COHERE_BATCH_SIZE]  # TODO: remove this to allow all chunks
                embeddings = self._embed_with_retry(input=splitted_chunks, input_type="search_document")

            await self._save_chunks_new(document_id, splitted_chunks, embeddings)

        except Exception as e:
            logger.error(f"Failed to ingest document {document_id}: {e}", exc_info=True)
            # Update document status to failed
            try:
                async with get_db_session() as session:
                    await session.execute(
                        update(KnowledgeBaseDocumentNew)
                        .where(KnowledgeBaseDocumentNew.id == document_id)
                        .values(ingestion_status=IngestionStatus.failed)
                    )
                    await session.commit()
            except Exception as status_update_error:
                logger.error(f"Failed to update document status to failed: {status_update_error}", exc_info=True)

            sentry_sdk.capture_exception(e)
            raise

    async def ingest_documents_from_s3(self, session: AsyncSession, s3_folder_path: str) -> list[str]:
        s3_client = boto3.client(
            "s3",
            aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
            aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
            region_name=settings.AWS_REGION,
            endpoint_url=settings.s3_endpoint,
        )
        bucket = settings.s3_bucket_name
        prefix = s3_folder_path if s3_folder_path.endswith("/") else f"{s3_folder_path}/"

        objects_response = s3_client.list_objects_v2(Bucket=bucket, Prefix=prefix)
        if "Contents" not in objects_response:
            print(f"No documents found in bucket {bucket} under {s3_folder_path}")
            return []
        print(f"Ingesting {len(objects_response['Contents'])} documents from {s3_folder_path}")

        doc_file_paths: list[str] = []
        for obj in objects_response["Contents"]:
            key = obj["Key"]
            if key.endswith("/"):  # skip folders
                continue

            try:
                # Download file from S3 into memory
                response = s3_client.get_object(Bucket=bucket, Key=key)
                file_content = response["Body"].read()

                # Create UploadFile object from S3 file
                file = UploadFile(
                    filename=key.split("/")[-1],
                    file=BytesIO(file_content),  # Get just the filename from the S3 key
                )

                await self.ingest_document(file, key)
                doc_file_paths.append(key)
                print(f"Successfully ingested document from S3 key: {key}")
            except Exception as e:
                print(f"Failed to ingest document {key}: {str(e)}")
                continue

        return doc_file_paths

    async def delete_document(self, session: AsyncSession, file_path: str, is_folder: bool):
        """Delete a document or folder from the database."""
        try:
            if is_folder:
                # Ensure the path acts as a prefix
                if not file_path.endswith("/"):
                    file_path += "/"
                query = delete(KnowledgeBaseDocument).where(KnowledgeBaseDocument.file_path.startswith(file_path))
            else:
                query = delete(KnowledgeBaseDocument).where(KnowledgeBaseDocument.file_path == file_path)

            result = await session.execute(query)
        except Exception as e:
            logger.error(f"Error deleting from database for path {file_path}: {e}", exc_info=True)
            raise e

    async def delete_document_v2(self, session: AsyncSession, user_id: UUID, document_id: str) -> list[str]:
        """Delete a document or folder from the new knowledge base tables by document_id."""
        try:
            # First, find the document by document_id
            query = select(KnowledgeBaseDocumentNew).where(
                KnowledgeBaseDocumentNew.user_id == user_id, KnowledgeBaseDocumentNew.id == document_id
            )
            document_to_delete = await session.scalar(query)

            if not document_to_delete:
                raise HTTPException(status_code=404, detail="Document not found")

            is_folder = document_to_delete.is_folder
            s3_keys_to_delete = []

            if is_folder:
                # For folders, find all documents that start with the folder's virtual_path
                virtual_path = document_to_delete.virtual_path
                if not virtual_path.endswith("/"):
                    virtual_path += "/"

                # Find all documents in this folder
                folder_query = select(KnowledgeBaseDocumentNew).where(
                    KnowledgeBaseDocumentNew.user_id == user_id,
                    KnowledgeBaseDocumentNew.virtual_path.startswith(virtual_path),
                )
                documents_in_folder = await session.execute(folder_query)
                documents_list = documents_in_folder.scalars().all()

                if documents_list:
                    document_ids = [doc.id for doc in documents_list]
                    s3_keys_to_delete = [doc.s3_key for doc in documents_list]

                    # Delete the documents (chunks will cascade delete)
                    delete_query = delete(KnowledgeBaseDocumentNew).where(KnowledgeBaseDocumentNew.id.in_(document_ids))
                    await session.execute(delete_query)
            else:
                # For single files, delete just this document
                s3_keys_to_delete = [document_to_delete.s3_key]

                # Delete the document (chunks will cascade delete)
                delete_query = delete(KnowledgeBaseDocumentNew).where(KnowledgeBaseDocumentNew.id == document_id)
                await session.execute(delete_query)

            return s3_keys_to_delete

        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Error deleting from database for document_id {document_id}: {e}", exc_info=True)
            raise e

    async def create_folder_v2(self, user_id: UUID, path: str, recursive: bool = False) -> tuple[str, str]:
        # Ensure the path ends with "/" to indicate it's a folder
        if not path.endswith("/"):
            path += "/"

        async with get_db_session() as session:
            if recursive:
                # Create all folders in the path (including the target folder)
                await self._create_folders_recursive(session, user_id, path)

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
                folder_id = await self._create_single_folder(session, user_id, path)
                return folder_id, path

    async def _create_folders_recursive(self, session: AsyncSession, user_id: UUID, target_path: str) -> None:
        """Create all folders in the path recursively, including the target folder."""
        if not target_path or target_path == S3Folder.DOCUMENTS or target_path == f"{S3Folder.DOCUMENTS}/":
            return

        # Ensure target_path ends with "/" for folder
        if not target_path.endswith("/"):
            target_path += "/"

        path_obj = Path(target_path.rstrip("/"))

        # Safety check: ensure the path is actually under the documents folder
        if not path_obj.is_relative_to(S3Folder.DOCUMENTS):
            raise HTTPException(status_code=400, detail=f"Path '{target_path}' is not within the documents folder")

        folders_to_create = []
        max_iterations = 20  # Safety limit to prevent infinite loops
        iterations = 0

        # Build list of all folder paths that need to exist
        current_path = path_obj
        while current_path != Path(S3Folder.DOCUMENTS):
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
            await self._create_single_folder(session, user_id, folder_virtual_path)

    async def _create_single_folder(self, session: AsyncSession, user_id: UUID, virtual_path: str) -> str:
        """Create a single folder if it doesn't exist. Returns folder_id."""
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

    async def get_document(self, session: AsyncSession, file_path: str):
        """Fetch a document from the database."""
        query = select(KnowledgeBaseDocument).where(KnowledgeBaseDocument.file_path == file_path).limit(1)
        result = await session.scalar(query)
        return result

    async def get_document_by_id_v2(
        self, user_id: UUID, session: AsyncSession, document_id: str
    ) -> KnowledgeBaseDocumentNew | None:
        """Get a document by its ID and validate user access."""
        query = select(KnowledgeBaseDocumentNew).where(
            KnowledgeBaseDocumentNew.id == document_id, KnowledgeBaseDocumentNew.user_id == user_id
        )
        return await session.scalar(query)

    async def update_last_opened_v2(self, user_id: UUID, session: AsyncSession, document_id: str):
        """Update the last_opened_at timestamp for a document."""
        update_stmt = (
            update(KnowledgeBaseDocumentNew)
            .where(KnowledgeBaseDocumentNew.id == document_id, KnowledgeBaseDocumentNew.user_id == user_id)
            .values(last_opened_at=datetime.now())
        )
        await session.execute(update_stmt)

    async def get_document_content_v2(
        self, user_id: UUID, session: AsyncSession, document_id: str
    ) -> tuple[str, bytes | None]:
        """Get document name and content bytes by document ID."""
        query = select(KnowledgeBaseDocumentNew).where(
            KnowledgeBaseDocumentNew.id == document_id,
            KnowledgeBaseDocumentNew.user_id == user_id,
            KnowledgeBaseDocumentNew.is_folder == False,
        )
        document = await session.scalar(query)

        if not document:
            raise HTTPException(status_code=404, detail="Document not found or you don't have access to it")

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

    async def _fetch_documents_content(self, session: AsyncSession, closest_documents: list[dict]) -> list[dict]:
        """
        Fetch full content for documents by aggregating their chunks.
        For PDF files, content is set to empty string since they're processed as images.

        Args:
            session: Database session
            closest_documents: List of documents from hybrid search with id, file_path, score, file_name

        Returns:
            List of documents with aggregated content added
        """
        if not closest_documents:
            return []

        document_ids = [doc["id"] for doc in closest_documents]

        # Simple query to aggregate all chunks per document
        content_query = text(
            """
            SELECT
                d.id,
                STRING_AGG(ec.content, ' ' ORDER BY ec.chunk_index) AS aggregated_content
            FROM knowledge_base_documents d
            LEFT JOIN embedding_chunk ec ON d.id = ec.knowledge_base_document_id
            WHERE d.id = ANY(:document_ids)
            GROUP BY d.id
        """
        )

        content_result = await session.execute(content_query, {"document_ids": document_ids})
        content_mapping = {row.id: row.aggregated_content or "" for row in content_result.mappings()}

        documents_with_content = []
        for doc in closest_documents:
            # PDF files are processed as images for the LLM, not as markdown, therefore we set content=""
            is_pdf = doc["file_name"].lower().endswith(".pdf")
            doc_content = "" if is_pdf else content_mapping.get(doc["id"], "")

            documents_with_content.append(
                {
                    "file_path": doc["file_path"],
                    "id": doc["id"],
                    "score": doc["score"],
                    "file_name": doc["file_name"],
                    "content": doc_content,
                }
            )

        return documents_with_content

    async def _llm_rerank_documents(self, documents: list[dict], query_text: str) -> list[dict]:
        """
        Custom re-ranking step using GPT-4.1 LLM to refine the final list of documents.

        Args:
            documents: List of document mappings from the hybrid search
            query_text: Original search query

        Returns:
            Re-ranked list of documents
        """
        # TODO: re-rank on chunks instead of whole document, requires contextual retrieval
        prompt_template = Template(
            """
<retrieved_documents>
{%- for doc in documents %}
    <document id="{{ doc.id }}" filename="{{ doc.file_name }}">
        <content>{{ doc.content }}</content>
    </document>
{%- endfor %}
</retrieved_documents>

<query>
{{ query }}
</query>
I provided you with the full markdown contents of several documents that an external search system retrieved. I want you to only keep the documents that are relevant to the user's query. Return the ids of the documents that are relevant to the user's query, you can discard the rest. Even if a document has a small amount of content that is highly relevant (e.g. a sentence or even a keyword), then you should still keep it. The ids must be ordered by relevance to the user's query, the most relevant document must be in the beginning of the list and least relevant in the end.
"""
        )

        prompt = prompt_template.render(
            documents=documents,
            query=query_text,
        )

        # TODO: restrict the context window size
        response = self.openai_client.beta.chat.completions.parse(
            model="gpt-4.1-mini",
            messages=[
                {"role": "system", "content": "You are an AI Assistant. Follow user's instructions concisely."},
                {"role": "user", "content": prompt},
            ],
            response_format=RankedDocuments,
        )
        ranked_document_ids: list[str] = response.choices[0].message.parsed.final_document_ids
        doc_map = {str(doc["id"]): doc for doc in documents}
        ranked_documents = [doc_map[doc_id] for doc_id in ranked_document_ids if doc_id in doc_map]

        return ranked_documents

    async def search_documents(
        self, user_id: str, session: AsyncSession, query: SearchKnowledgeBaseRequest
    ) -> SearchKnowledgeBaseResponse:
        """
        Hybrid search with chunking and re-ranking:
        1) Fetch n relevant documents
          (i) Fetch k closest chunks to the query embedding
          (ii) Fetch documents from the k chunks
          (iii) Fetch documents based on keyword search
          (iv) Fuse/merge results with RRF
        2) Fetch full document contents across all chunks from n documents
        3) Rerank documents with LLM
        """
        try:
            query_embedding = self._embed_with_retry(input=[query.query_text], input_type="search_query")[0]
        except Exception as e:
            logger.error(f"Failed to embed search query: {e}", exc_info=True)
            raise HTTPException(
                status_code=502, detail="Search service temporarily unavailable. Please try again later."
            )

        # TODO: Add weight to semantic vs. keyword search
        hybrid_query = text(
            """
            WITH semantic_chunks AS (
                SELECT d.file_path,
                    ec.embedding <=> :query_embedding AS distance
                FROM embedding_chunk ec
                JOIN knowledge_base_documents d ON ec.knowledge_base_document_id = d.id
                WHERE d.file_path LIKE :user_id
                ORDER BY ec.embedding <=> :query_embedding
                LIMIT :chunks_limit
            ),
            semantic_search AS (
                SELECT file_path,
                    RANK() OVER (ORDER BY MIN(distance)) AS rank
                FROM semantic_chunks
                GROUP BY file_path
                ORDER BY MIN(distance)
                LIMIT :initial_doc_limit
            ),
            keyword_search AS (
                SELECT file_path,
                    RANK() OVER (ORDER BY ts_rank_cd(fts, query) DESC) AS rank
                FROM knowledge_base_documents, plainto_tsquery('english', :query) query
                WHERE fts @@ query AND file_path LIKE :user_id
                ORDER BY ts_rank_cd(fts, query) DESC
                LIMIT :initial_doc_limit
            ),
            ranked_results AS (
                SELECT
                    COALESCE(semantic_search.file_path, keyword_search.file_path) AS file_path,
                    COALESCE(1.0 / (:k + semantic_search.rank), 0.0) +
                    COALESCE(1.0 / (:k + keyword_search.rank), 0.0) AS score
                FROM semantic_search
                FULL OUTER JOIN keyword_search ON semantic_search.file_path = keyword_search.file_path
                ORDER BY score DESC
                LIMIT :final_doc_limit
            )
            SELECT
                r.file_path,
                d.id,
                r.score,
                d.file_name
            FROM ranked_results r
            JOIN knowledge_base_documents d ON r.file_path = d.file_path
            ORDER BY r.score DESC
        """
        )
        closest_documents_stmt = await session.execute(
            hybrid_query,
            {
                "query": query.query_text,
                "query_embedding": query_embedding,
                "k": self.k,
                "user_id": user_id + "/%",
                "chunks_limit": self.chunks_limit,
                "initial_doc_limit": 20,
                "final_doc_limit": query.max_num_documents * 2,
            },
        )

        closest_documents = closest_documents_stmt.mappings().all()

        if not closest_documents:
            logger.info("No documents found in hybrid search")
            return SearchKnowledgeBaseResponse(documents=[])

        documents_with_content = await self._fetch_documents_content(session, closest_documents)

        if not documents_with_content:
            logger.info("No document content fetched")
            return SearchKnowledgeBaseResponse(documents=[])

        reranked_documents = await self._llm_rerank_documents(documents_with_content, query.query_text)
        ranked_documents = reranked_documents[: query.max_num_documents]

        return SearchKnowledgeBaseResponse(documents=ranked_documents)

    async def _fetch_documents_content_v2(self, session: AsyncSession, closest_documents: list[dict]) -> list[dict]:
        """
        Fetch full content for documents by aggregating their chunks.
        For PDF files, content is set to empty string since they're processed as images.
        """
        if not closest_documents:
            return []

        document_ids = [doc["id"] for doc in closest_documents]

        # Simple query to aggregate all chunks per document using v2 tables
        content_query = text(
            """
            SELECT
                d.id::text,
                STRING_AGG(c.content, ' ' ORDER BY c.chunk_index) AS aggregated_content
            FROM knowledge_base_document_new d
            LEFT JOIN chunk c ON d.id = c.knowledge_base_document_id
            WHERE d.id::text = ANY(:document_ids)
            GROUP BY d.id
        """
        )

        content_result = await session.execute(content_query, {"document_ids": document_ids})
        content_mapping = {row.id: row.aggregated_content or "" for row in content_result.mappings()}

        documents_with_content = []
        for doc in closest_documents:
            # PDF files are processed as images for the LLM, not as markdown, therefore we set content=""
            is_pdf = doc["virtual_path"].lower().endswith(".pdf")
            doc_content = "" if is_pdf else content_mapping.get(doc["id"], "")

            documents_with_content.append(
                {
                    "file_path": doc["virtual_path"],
                    "id": doc["id"],
                    "score": doc["score"],
                    "file_name": Path(doc["virtual_path"]).name,
                    "content": doc_content,
                }
            )

        return documents_with_content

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
        WHERE d.user_id = :user_id
            AND d.ingestion_status = 'success'
        ORDER BY c.embedding <=> :query_embedding
        LIMIT :chunks_limit
        """

    def _keyword_chunks_cte(self) -> str:
        """Find best chunks by based on Full Text Search."""
        return """
        SELECT
            c.id as chunk_id,
            d.id as doc_id,
            d.virtual_path,
            ROW_NUMBER() OVER (ORDER BY ts_rank_cd(c.fts, query) DESC) AS rank
        FROM chunk c
        JOIN knowledge_base_document_new d ON c.knowledge_base_document_id = d.id,
        plainto_tsquery('english', :query) query
        WHERE c.fts @@ query
            AND d.user_id = :user_id
            AND d.ingestion_status = 'success'
        ORDER BY ts_rank_cd(c.fts, query) DESC
        LIMIT :chunks_limit
        """

    def _chunk_fusion_rrf_cte(self) -> str:
        """Fuse chunks from semantic and keyword search with RRF."""
        return f"""
        SELECT
            COALESCE(s.chunk_id, k.chunk_id) as chunk_id,
            COALESCE(s.doc_id, k.doc_id) as doc_id,
            COALESCE(s.virtual_path, k.virtual_path) as virtual_path,
            COALESCE(1.0 / ({self.k} + s.rank), 0.0) +
            COALESCE(1.0 / ({self.k} + k.rank), 0.0) AS chunk_score
        FROM semantic_chunks s
        FULL OUTER JOIN keyword_chunks k ON s.chunk_id = k.chunk_id
        ORDER BY chunk_score DESC
        """

    def _document_scores_cte(self) -> str:
        """Aggregate chunk scores by document with AVG and MAX scores.
        AVG and MAX are independent of the length of the document."""
        return """
        SELECT
            doc_id,
            virtual_path,
            AVG(chunk_score) as avg_score,
            MAX(chunk_score) as max_score
        FROM fused_chunks
        GROUP BY doc_id, virtual_path
        """

    def _document_union_cte(self) -> str:
        """Combine AVG and MAX ranked documents into a single set of top documents using UNION."""
        return """
        SELECT doc_id
        FROM (
            SELECT doc_id, ROW_NUMBER() OVER (ORDER BY avg_score DESC) as avg_rank
            FROM document_scores
        ) avg_ranked
        WHERE avg_rank <= :initial_doc_limit
        UNION
        SELECT doc_id
        FROM (
            SELECT doc_id, ROW_NUMBER() OVER (ORDER BY max_score DESC) as max_rank
            FROM document_scores
        ) max_ranked
        WHERE max_rank <= :initial_doc_limit
        """

    def _final_select(self) -> str:
        """Select the final documents with their scores."""
        return """
        SELECT
            fd.doc_id::text as id,
            ds.virtual_path,
            ds.avg_score as score
        FROM final_documents fd
        INNER JOIN document_scores ds ON fd.doc_id = ds.doc_id
        ORDER BY ds.avg_score DESC
        """

    def _build_hybrid_search_query(self) -> str:
        """Build the complete hybrid search query from CTEs."""
        return f"""
        WITH semantic_chunks AS ({self._semantic_chunks_cte()}),
             keyword_chunks AS ({self._keyword_chunks_cte()}),
             fused_chunks AS ({self._chunk_fusion_rrf_cte()}),
             document_scores AS ({self._document_scores_cte()}),
             final_documents AS ({self._document_union_cte()})
        {self._final_select()}
        """

    async def search_documents_v2(
        self, user_id: UUID, session: AsyncSession, query: SearchKnowledgeBaseRequest
    ) -> SearchKnowledgeBaseResponseV2:
        """
        Hybrid search with chunking and re-ranking:
        1) Fetch n relevant documents
          (i) Fetch k closest semantic chunks to the query embedding
          (ii) Fetch k closest keyword chunks to the query
          (iii) Fuse/merge chunks with RRF -> multiple chunks per document with scores
          (iv) Aggregate across chunks by document with AVG and MAX scores -> top documents
        2) Fetch full document contents across all chunks from n documents
        3) Rerank documents with LLM
        """
        try:
            query_embedding = self._embed_with_retry(input=[query.query_text], input_type="search_query")[0]
        except Exception as e:
            logger.error(f"Failed to embed search query: {e}", exc_info=True)
            raise HTTPException(
                status_code=502, detail="Search service temporarily unavailable. Please try again later."
            )

        # Build the hybrid query using decomposed methods
        hybrid_query = text(self._build_hybrid_search_query())
        closest_documents_stmt = await session.execute(
            hybrid_query,
            {
                "query": query.query_text,
                "query_embedding": query_embedding,
                "k": self.k,
                "user_id": user_id,
                "chunks_limit": self.chunks_limit,
                "initial_doc_limit": max(
                    3, query.max_num_documents * 2
                ),  # number of documents to fetch from keyword and semantic search separately
                "final_doc_limit": max(3, query.max_num_documents * 2),
            },
        )

        closest_documents = closest_documents_stmt.mappings().all()

        if not closest_documents:
            logger.info("No documents found in hybrid search")
            return SearchKnowledgeBaseResponseV2(documents=[])

        documents_with_content = await self._fetch_documents_content_v2(session, closest_documents)

        if not documents_with_content:
            logger.info("No document content fetched")
            return SearchKnowledgeBaseResponseV2(documents=[])

        reranked_documents = await self._llm_rerank_documents(documents_with_content, query.query_text)
        ranked_documents = reranked_documents[: query.max_num_documents]

        return SearchKnowledgeBaseResponseV2(documents=ranked_documents)

    async def list_documents(
        self,
        user_id: UUID,
        session: AsyncSession,
        sort_by: ListDocumentsSortBy = ListDocumentsSortBy.LAST_OPENED_AT,
        order: OrderDirection = OrderDirection.DESC,
        limit: int | None = None,
    ) -> ListDocumentsResponse:
        """Lists documents for a user with sorting, ordering, and limiting."""
        stmt = select(KnowledgeBaseDocument).where(
            KnowledgeBaseDocument.file_path.startswith(f"{user_id}/"), KnowledgeBaseDocument.last_opened_at != None
        )

        sort_column = getattr(KnowledgeBaseDocument, sort_by.value)
        if order == OrderDirection.DESC:
            stmt = stmt.order_by(desc(sort_column))
        else:
            stmt = stmt.order_by(asc(sort_column))

        if limit is not None:
            stmt = stmt.limit(limit)

        result = await session.execute(stmt)
        documents_orm = result.scalars().all()

        # Convert ORM objects to Pydantic models
        documents_dto = [DocumentListItemResponse.model_validate(doc) for doc in documents_orm]

        return documents_dto

    async def list_documents_v2(
        self,
        user_id: UUID,
        session: AsyncSession,
        sort_by: ListDocumentsSortBy = ListDocumentsSortBy.LAST_OPENED_AT,
        order: OrderDirection = OrderDirection.DESC,
        limit: int | None = None,
        include_folders: bool = True,
        include_pending: bool = True,
    ) -> list[DocumentListItemResponseV2]:
        """Lists documents for a user with sorting, ordering, and limiting using v2 tables."""
        stmt = select(KnowledgeBaseDocumentNew).where(KnowledgeBaseDocumentNew.user_id == user_id)

        if not include_folders:
            stmt = stmt.where(KnowledgeBaseDocumentNew.is_folder == False)

        if not include_pending:
            stmt = stmt.where(KnowledgeBaseDocumentNew.ingestion_status == IngestionStatus.success)

        if sort_by == ListDocumentsSortBy.LAST_OPENED_AT:
            stmt = stmt.where(KnowledgeBaseDocumentNew.last_opened_at != None)

        # Handle sorting - need to map sort_by to the correct column
        if sort_by == ListDocumentsSortBy.FILE_NAME:
            # For virtual_path, we'll sort by the virtual_path itself since file_name is derived
            sort_column = KnowledgeBaseDocumentNew.virtual_path
        else:
            sort_column = getattr(KnowledgeBaseDocumentNew, sort_by.value)

        if order == OrderDirection.DESC:
            stmt = stmt.order_by(desc(sort_column))
        else:
            stmt = stmt.order_by(asc(sort_column))

        if limit is not None:
            stmt = stmt.limit(limit)

        result = await session.execute(stmt)
        documents_orm = result.scalars().all()

        # Convert ORM objects to Pydantic models with derived file_name
        documents = []
        for doc in documents_orm:
            # Derive file_name from virtual_path using pathlib
            file_name = Path(doc.virtual_path.rstrip("/")).name

            doc_dict = {
                "id": str(doc.id),
                "virtual_path": doc.virtual_path,
                "file_name": file_name,
                "is_folder": doc.is_folder,
                "ingestion_status": doc.ingestion_status.value if doc.ingestion_status else None,
                "updated_at": doc.updated_at,
                "created_at": doc.created_at,
                "last_opened_at": doc.last_opened_at,
            }
            documents.append(DocumentListItemResponseV2(**doc_dict))

        return documents

    async def list_by_path_v2(
        self,
        user_id: UUID,
        session: AsyncSession,
        path: str,
        include_folders: bool = True,
    ) -> list[ListByPathItemResponse]:
        """Lists files and folders in a specific path (non-recursive)."""

        query_path = Path(path)

        stmt = select(KnowledgeBaseDocumentNew).where(KnowledgeBaseDocumentNew.user_id == user_id)

        # Filter documents that are children of this path
        stmt = stmt.where(KnowledgeBaseDocumentNew.virtual_path.startswith(f"{query_path}/"))

        if not include_folders:
            stmt = stmt.where(KnowledgeBaseDocumentNew.is_folder == False)

        result = await session.execute(stmt)
        documents = result.scalars().all()

        items = []
        for doc in documents:
            doc_path = Path(doc.virtual_path.rstrip("/"))

            if doc_path == query_path:
                continue

            # Check if doc_path is exactly one level deeper than query_path
            try:
                relative_path = doc_path.relative_to(query_path)
                if len(relative_path.parts) > 1:
                    continue  # Skip nested items
                item_name = str(relative_path)
            except ValueError:
                continue  # doc_path is not under query_path

            items.append(
                ListByPathItemResponse(
                    name=item_name,
                    path=doc.virtual_path,
                    document_id=str(doc.id),
                    uploadDate=doc.updated_at.isoformat() if doc.updated_at else None,
                    size=0,  # We don't store file size in the database
                    isFolder=doc.is_folder,
                    isIngested=doc.ingestion_status == IngestionStatus.success if doc.ingestion_status else None,
                )
            )

        return items

    async def rename_document(
        self,
        session: AsyncSession,
        user_id: str,
        old_key: str,
        new_key: str,
        is_folder: bool,
    ):
        """
        Renames a document both in the database and S3 storage atomically.
        """
        old_key_with_user = str(Path(user_id) / Path(old_key))
        new_key_with_user = str(Path(user_id) / Path(new_key))

        new_filename = Path(new_key).name
        if not new_filename or not new_filename.split(".")[0]:
            raise HTTPException(status_code=400, detail="New key must include a filename.")

        old_ext = Path(old_key).suffix
        new_ext = Path(new_key).suffix
        if old_ext != new_ext:
            raise HTTPException(status_code=400, detail="File extension cannot be changed during rename.")

        s3_client = boto3.client(
            "s3",
            aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
            aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
            region_name=settings.AWS_REGION,
            endpoint_url=settings.s3_endpoint,
        )

        try:
            s3_client.head_object(Bucket=settings.s3_bucket_name, Key=new_key_with_user)
            # If head_object succeeds, the file exists
            raise HTTPException(status_code=409, detail=f"A file with the name '{new_key}' already exists.")
        except ClientError as e:
            if e.response["Error"]["Code"] != "404":
                logger.error(f"Error checking S3 object existence for {new_key_with_user}: {e}", exc_info=True)
                raise HTTPException(status_code=500, detail="Failed to check file existence.")
            # If error is 404, the file does not exist, which is good, continue.

        try:
            # 1. Update the database record and check if the document exists
            new_filename = new_key.split("/")[-1]
            stmt_update = (
                update(KnowledgeBaseDocument)
                .where(KnowledgeBaseDocument.file_path == old_key_with_user)
                .values(file_path=new_key_with_user, file_name=new_filename, updated_at=datetime.now())
            )
            update_result = await session.execute(stmt_update)
            if update_result.rowcount == 0:
                raise HTTPException(status_code=404, detail="Original document not found.")

            # 2. Copy the S3 object
            copy_source = {"Bucket": settings.s3_bucket_name, "Key": old_key_with_user}
            s3_client.copy_object(CopySource=copy_source, Bucket=settings.s3_bucket_name, Key=new_key_with_user)

            # 3. Delete the old S3 object
            s3_client.delete_object(Bucket=settings.s3_bucket_name, Key=old_key_with_user)

            # Transaction commits automatically if no exceptions were raised

        except HTTPException:
            raise
        except ClientError as e:
            # Catch S3 ClientErrors that occurred during copy/delete
            logger.error(
                f"S3 error during rename from {old_key_with_user} to {new_key_with_user} after DB update attempt: {e}",
                exc_info=True,
            )
            # DB transaction was already rolled back by session.begin()
            raise HTTPException(status_code=500, detail=f"Failed to rename file in S3: {str(e)}")
        except Exception as e:
            logger.error(
                f"Unexpected error during rename from {old_key} to {new_key} for user {user_id}: {e}", exc_info=True
            )
            raise HTTPException(status_code=500, detail="Failed to rename document due to an internal error.")

    async def rename_document_v2(
        self,
        session: AsyncSession,
        user_id: UUID,
        document_id: str,
        new_virtual_path: str,
    ):
        """
        Renames a document in the v2 knowledge base architecture.
        Only updates the virtual_path in the database - S3 key stays the same since it's based on document ID.
        """
        # 1. First, get the document to check if it exists and get current info
        query = select(KnowledgeBaseDocumentNew).where(
            KnowledgeBaseDocumentNew.user_id == user_id, KnowledgeBaseDocumentNew.id == document_id
        )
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
            if not new_filename or not new_filename.split(".")[0]:
                raise HTTPException(status_code=400, detail="New path must include a filename.")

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
                    .values(virtual_path=new_virtual_path, updated_at=datetime.now())
                )
                folder_result = await session.execute(stmt_update_folder)

                if folder_result.rowcount == 0:
                    raise HTTPException(status_code=404, detail="Failed to update folder in database.")

                # Update all documents inside this folder
                stmt_update_children = (
                    update(KnowledgeBaseDocumentNew)
                    .where(
                        KnowledgeBaseDocumentNew.user_id == user_id,
                        KnowledgeBaseDocumentNew.virtual_path.startswith(old_folder_path),
                        KnowledgeBaseDocumentNew.id != document_id,
                    )
                    .values(
                        virtual_path=func.concat(
                            new_virtual_path,
                            func.substring(KnowledgeBaseDocumentNew.virtual_path, len(old_folder_path) + 1),
                        ),
                        updated_at=datetime.now(),
                    )
                )
                children_result = await session.execute(stmt_update_children)

                logger.info(
                    f"Successfully renamed folder {document_id} from '{old_folder_path}' to '{new_virtual_path}' "
                    f"and updated {children_result.rowcount} child documents"
                )
            else:
                # For files, just update the single record
                stmt_update = (
                    update(KnowledgeBaseDocumentNew)
                    .where(KnowledgeBaseDocumentNew.id == document_id)
                    .values(virtual_path=new_virtual_path, updated_at=datetime.now())
                )
                update_result = await session.execute(stmt_update)

                if update_result.rowcount == 0:
                    raise HTTPException(status_code=404, detail="Failed to update document in database.")

                logger.info(
                    f"Successfully renamed document {document_id} from '{document.virtual_path}' to '{new_virtual_path}'"
                )

        except HTTPException:
            raise
        except Exception as e:
            logger.error(f"Unexpected error during rename for document {document_id}: {e}", exc_info=True)
            raise HTTPException(status_code=500, detail="Failed to rename document due to an internal error.")

    async def download_documents_v2(
        self, user_id: UUID, session: AsyncSession, document_ids: list[str]
    ) -> tuple[bytes, str, str | None]:
        """
        Download one or more documents by their IDs.
        Returns: (file_content, content_type, filename) for single file or (zip_content, "application/zip", "download.zip") for multiple files
        """
        if not document_ids:
            raise HTTPException(status_code=400, detail="No document IDs provided")

        query = select(KnowledgeBaseDocumentNew).where(
            KnowledgeBaseDocumentNew.user_id == user_id,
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


def ingest_document_job(file_copy: UploadFile, s3_key: str):
    """Background job for ingesting/re-ingesting a document (when document is saved in Editor)."""
    try:
        knowledge_base_service = KnowledgeBaseService()
        asyncio.run(knowledge_base_service.ingest_document(file_copy, s3_key))
        logger.info(f"Background ingestion job for {s3_key} completed successfully.")
    except Exception as e:
        logger.error(f"Background ingestion job for {s3_key} failed: {e}", exc_info=True)
        # Don't re-raise here - let the job fail and potentially be retried by the scheduler


def ingest_document_job_new(document_id: str, file_copy: UploadFile):
    """Background job for ingesting/re-ingesting a document (when document is saved in Editor)."""
    try:
        knowledge_base_service = KnowledgeBaseService()
        asyncio.run(knowledge_base_service.ingest_document_new(document_id, file_copy))
        logger.info(f"Background ingestion job for {document_id} completed successfully.")
    except Exception as e:
        logger.error(f"Background ingestion job for {document_id} failed: {e}", exc_info=True)
        # Don't re-raise here - let the job fail and potentially be retried by the scheduler
