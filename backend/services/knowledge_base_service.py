import asyncio
import logging
import time
from datetime import datetime, timedelta
from io import BytesIO
from pathlib import Path
from uuid import UUID

import boto3
import cohere
import numpy as np
from botocore.exceptions import ClientError
from fastapi import HTTPException, UploadFile
from pypdf import PdfReader
from sqlalchemy import asc, delete, desc, select, text, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from config import settings
from db.models import EmbeddingChunk, KnowledgeBaseDocument
from db.session import engine, get_db_session
from models.knowledge_base_document import (
    DocumentListItemResponse,
    ListDocumentsResponse,
    ListDocumentsSortBy,
    OrderDirection,
    SearchKnowledgeBaseRequest,
    SearchKnowledgeBaseResponse,
)
from models.s3 import S3Folder
from scheduler import scheduler
from services.file_extraction_service import FileExtraction
from utils.constants import EMBEDDING_DIMENSION, MAX_PDF_KB_PAGES
from utils.documents import extract_images, extract_text_from_pdf, image_bytes_to_base64_uri

logger = logging.getLogger(__name__)


class KnowledgeBaseService:
    def __init__(self, file_extraction: FileExtraction = FileExtraction(), k: int = 60, initial_limit: int = 20):
        self.file_extraction = file_extraction
        self.k = k  # smoothing factor for hybrid search
        self.initial_limit = initial_limit  # number of results to fetch from each search method
        self.co_client = cohere.ClientV2(api_key=settings.COHERE_API_KEY)

    def _embed_with_retry(self, max_retries: int = 1, base_delay: float = 2.0, **embed_kwargs) -> list[list[float]]:
        """
        Helper method to call Cohere embed API with retry logic.
        Args:
            max_retries: Maximum number of retry attempts
            base_delay: Base delay in seconds between retries (will be exponentially increased)
            **embed_kwargs: Arguments to pass to co_client.embed()
        """
        # TODO we should have a "retry" queue later for retry ingestion jobs
        last_exception = None

        for attempt in range(max_retries + 1):
            try:
                response = self.co_client.embed(
                    embedding_types=["float"], output_dimension=EMBEDDING_DIMENSION, **embed_kwargs
                )
                return np.array(response.embeddings.float)
            except Exception as e:
                last_exception = e

                if attempt < max_retries:
                    # Calculate delay with exponential backoff
                    delay = base_delay * (2**attempt)
                    logger.warning(
                        f"Cohere embedding API failed (attempt {attempt + 1}/{max_retries + 1}): {e}. "
                        f"Retrying in {delay} seconds..."
                    )
                    time.sleep(delay)
                else:
                    logger.error(f"Cohere embedding API failed after {max_retries + 1} attempts: {e}", exc_info=True)

        raise Exception(f"Cohere embedding API failed after {max_retries + 1} attempts. Last error: {last_exception}")

    def embed_texts(self, texts: list[str], model_name: str = "embed-v4.0") -> list[list[float]]:
        return self._embed_with_retry(model=model_name, texts=texts, input_type="search_document")

    def embed_images(self, image_uris: list[str], model_name: str = "embed-v4.0") -> list[list[float]]:
        return self._embed_with_retry(model=model_name, images=image_uris, input_type="image")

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
            if num_pages > MAX_PDF_KB_PAGES:
                raise HTTPException(status_code=400, detail=f"We only support PDFs up to {MAX_PDF_KB_PAGES} pages.")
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

            s3_key = "/".join([user_id, path, file.filename])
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
            return "/".join(s3_key.split("/")[1:])
        except Exception as e:
            # Handle any other unexpected errors
            logger.error(e, exc_info=True)
            raise HTTPException(status_code=500, detail=f"Unexpected error during upload: {str(e)}")

    async def _save_document_with_tsvector(self, s3_key: str, file_name: str, text_content: str) -> int:
        """Save document metadata with computed FTS to the database."""
        async with get_db_session() as session:
            # Compute TSVECTOR for full document
            fts_result = await session.execute(
                text("SELECT to_tsvector('english', :content)"), {"content": text_content}
            )
            computed_fts = fts_result.scalar()

            # Insert/Update (upsert) document with FTS
            document_stmt = (
                insert(KnowledgeBaseDocument)
                .values(
                    file_path=s3_key,
                    file_name=file_name,
                    fts=computed_fts,
                )
                .on_conflict_do_update(
                    index_elements=[KnowledgeBaseDocument.file_path],
                    set_=dict(
                        file_name=document_stmt.excluded.file_name,
                        fts=document_stmt.excluded.fts,
                        updated_at=datetime.now(),
                    ),
                )
                .returning(KnowledgeBaseDocument.id)
            )

            result = await session.execute(document_stmt)
            document_id = result.scalar()

            if not document_id:
                raise HTTPException(status_code=500, detail="Failed to save document metadata")

            logger.info(f"Document metadata saved for {s3_key}, document_id: {document_id}")
            return document_id

    async def _save_chunks(self, document_id: int, contents: list[str], embeddings: list[list[float]]) -> None:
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
                            "content": content_chunk,
                            "embedding": embedding_chunk,
                            "chunk_index": i,
                        }
                        for i, (content_chunk, embedding_chunk) in enumerate(zip(contents, embeddings))
                    ]

                    await session.execute(insert(EmbeddingChunk).values(chunk_rows))

            except Exception as e:
                logger.error(f"Failed to ingest chunks for document_id {document_id}: {e}", exc_info=True)
                # NOTE: Don't re-raise - document is still saved, chunks can be retried later
                logger.warning(f"Document {document_id} saved but chunks failed - will need re-ingestion later")

    async def ingest_document(self, file: UploadFile, s3_key: str) -> None:
        """Process and ingest a document into the knowledge base."""
        file_ext = Path(file.filename).suffix.lower()

        try:
            if file_ext == ".pdf":  # as images
                extracted_contents = await extract_images(file)
                base64_urls = [image_bytes_to_base64_uri(image_bytes) for image_bytes in extracted_contents]
                embeddings = self.embed_images(base64_urls)

                text_content = await extract_text_from_pdf(file)
                splitted_chunks = base64_urls  # a chunk for pdf files is a page image
            else:  # as markdown
                extracted_markdown = await self.file_extraction.extract_markdown_from_file(file)
                splitted_chunks = await self.file_extraction.split_into_chunks(extracted_markdown)
                embeddings = self.embed_texts(splitted_chunks)
                text_content = extracted_markdown

            document_id = await self._save_document_with_tsvector(s3_key, file.filename, text_content)
            if not document_id:
                logger.error(f"Invalid document_id: {document_id} - cannot save chunks")
                return
            await self._save_chunks(document_id, splitted_chunks, embeddings)

        except Exception as e:
            logger.error(f"Failed to ingest document {s3_key}: {e}", exc_info=True)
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

    async def delete_document(self, session: AsyncSession, file_path: str):
        """Delete a document from the database."""
        try:
            query = delete(KnowledgeBaseDocument).where(KnowledgeBaseDocument.file_path == file_path)
            result = await session.execute(query)
            # if result.rowcount == 0:
            #     raise HTTPException(
            #         status_code=404,
            #         detail=f"DB: Document with file_path '{file_path}' not found",
            #     )
            await session.commit()
        except Exception as e:
            await session.rollback()
            raise e

    async def get_document(self, session: AsyncSession, file_path: str):
        """Fetch a document from the database."""
        query = select(KnowledgeBaseDocument).where(KnowledgeBaseDocument.file_path == file_path).limit(1)
        result = await session.scalar(query)
        return result

    async def search_documents(
        self, user_id: str, session: AsyncSession, query: SearchKnowledgeBaseRequest
    ) -> SearchKnowledgeBaseResponse:
        try:
            query_embedding = self.embed_texts([query.query_text])[0]
        except Exception as e:
            logger.error(f"Failed to embed search query: {e}", exc_info=True)
            raise HTTPException(
                status_code=502, detail="Search service temporarily unavailable. Please try again later."
            )

        hybrid_query = text(
            """
            WITH semantic_search AS (
                SELECT file_path,
                    RANK() OVER (ORDER BY embedding <=> :query_embedding) AS rank
                FROM knowledge_base_documents
                WHERE file_path LIKE :user_id
                ORDER BY embedding <=> :query_embedding
                LIMIT :initial_limit
            ),
            keyword_search AS (
                SELECT file_path,
                    RANK() OVER (ORDER BY ts_rank_cd(fts, query) DESC) AS rank
                FROM knowledge_base_documents, plainto_tsquery('english', :query) query
                WHERE fts @@ query AND file_path LIKE :user_id
                ORDER BY ts_rank_cd(fts, query) DESC
                LIMIT :initial_limit
            ),
            ranked_results AS (
                SELECT
                    COALESCE(semantic_search.file_path, keyword_search.file_path) AS file_path,
                    COALESCE(1.0 / (:k + semantic_search.rank), 0.0) +
                    COALESCE(1.0 / (:k + keyword_search.rank), 0.0) AS score
                FROM semantic_search
                FULL OUTER JOIN keyword_search ON semantic_search.file_path = keyword_search.file_path
                ORDER BY score DESC
                LIMIT :limit
            )
            SELECT
                r.file_path,
                d.id,
                r.score,
                d.file_name,
                d.content
            FROM ranked_results r
            JOIN knowledge_base_documents d ON r.file_path = d.file_path
            ORDER BY r.score DESC
        """
        )

        result = await session.execute(
            hybrid_query,
            {
                "query": query.query_text,
                "query_embedding": query_embedding,
                "k": self.k,
                "user_id": user_id + "/%",
                "initial_limit": self.initial_limit,
                "limit": query.n_documents,
            },
        )

        documents = result.mappings().all()
        return SearchKnowledgeBaseResponse(documents=list(documents))

    async def list_documents(
        self,
        user_id: str,
        session: AsyncSession,
        sort_by: ListDocumentsSortBy = ListDocumentsSortBy.LAST_OPENED_AT,
        order: OrderDirection = OrderDirection.DESC,
        limit: int | None = None,
    ):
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

    async def rename_document(
        self,
        session: AsyncSession,
        user_id: str,
        old_key: str,
        new_key: str,
    ):
        """
        Renames a document both in the database and S3 storage atomically.
        """
        old_key_with_user = f"{user_id}/{old_key}"
        new_key_with_user = f"{user_id}/{new_key}"

        if not new_key.split("/")[-1].split(".")[0]:
            raise HTTPException(status_code=400, detail="New key must include a filename.")

        old_ext = old_key.split(".")[-1] if "." in old_key else ""
        new_ext = new_key.split(".")[-1] if "." in new_key else ""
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
            async with session.begin():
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


def ingest_document_job(file_copy: UploadFile, s3_key: str):
    """Background job for ingesting/re-ingesting a document (when document is saved in Editor)."""
    try:
        knowledge_base_service = KnowledgeBaseService()
        asyncio.run(knowledge_base_service.ingest_document(file_copy, s3_key))
        logger.info(f"Background ingestion job for {s3_key} completed successfully.")
    except Exception as e:
        logger.error(f"Background ingestion job for {s3_key} failed: {e}", exc_info=True)
        # Don't re-raise here - let the job fail and potentially be retried by the scheduler
