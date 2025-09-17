import asyncio
import io
import logging
import time
import zipfile
from datetime import datetime
from io import BytesIO
from pathlib import Path
from textwrap import dedent
from typing import Any
from uuid import UUID, uuid4

import numpy as np
import sentry_sdk
from botocore.exceptions import ClientError
from fastapi import HTTPException, UploadFile
from jinja2 import Template
from litellm import embedding
from openai import OpenAI
from psycopg.errors import ForeignKeyViolation
from pydantic import BaseModel
from pydantic_ai.direct import model_request
from pydantic_ai.messages import BinaryContent, ModelRequest, UserPromptPart
from pydantic_ai.models.openai import OpenAIModel
from pydantic_ai.providers.openai import OpenAIProvider
from pydantic_ai.settings import ModelSettings
from sqlalchemy import ColumnElement, asc, case, delete, desc, func, or_, select, text, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.db.models import Chunk, IngestionStatus, KnowledgeBaseDocumentNew
from app.db.session import get_db_session
from app.models.knowledge_base_document import (
    CreateFolderResponse,
    FileResponse,
    KnowledgeBaseDocumentResponse,
    ListDocumentsSortBy,
    OrderDirection,
    RankedDocuments,
    SearchKnowledgeBaseRequest,
    SearchKnowledgeBaseResponse,
)
from app.models.s3 import Document, S3Folder
from app.services.document_parser.parser import DocumentParser
from app.services.file_extraction_service import FileExtraction
from app.utils.clients import create_retrying_client
from app.utils.constants import EMBEDDING_DIMENSION, INGESTION_MAX_CONCURRENCY, MAX_COHERE_BATCH_SIZE
from app.utils.documents import all_ancestor_dirs, extract_images, extract_text_from_pdf, image_bytes_to_base64_uri
from app.utils.files import TyceFile
from app.utils.s3 import bucket
from app.utils.splitter import CustomHTMLSplitter

logging.basicConfig(level=logging.INFO)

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
        self.openai_model = OpenAIModel("gpt-4.1-nano", provider=OpenAIProvider(http_client=create_retrying_client()))

    @staticmethod
    def get_document_s3_key(document_id: str, filename: str) -> str:
        dot_extension = Path(filename).suffix.lower()
        return f"{S3Folder.DOCUMENTS.value}/{document_id}{dot_extension}"

    def _embed_with_retry(self, max_retries: int = 2, base_delay: float = 2.0, **embed_kwargs) -> list[np.ndarray]:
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

    async def _embed_with_batching(self, input: list[str], **kwargs) -> list[np.ndarray]:
        semaphore = asyncio.Semaphore(INGESTION_MAX_CONCURRENCY)

        async def embed_batch(batch: list[str]) -> list[np.ndarray]:
            try:
                async with semaphore:
                    return self._embed_with_retry(input=batch, **kwargs)
            except Exception:
                raise

        n_batches = int(np.ceil(len(input) / MAX_COHERE_BATCH_SIZE))
        batches = [batch.tolist() for batch in np.array_split(input, n_batches)]
        tasks = [embed_batch(batch) for batch in batches]
        results = await asyncio.gather(*tasks)
        return [embedding for embeddings in results for embedding in embeddings]

    async def _generate_document_summary(self, content: str, filename: str) -> str:
        SUMMARY_PROMPT = dedent(
            f"""
        You are analyzing a document titled '{filename}'.
        <document_content>
        {content}
        </document_content>

        Your task is to create a comprehensive summary that includes:
        1. A 1-4 sentence overview of what this document is about. A concise overview of the document's main purpose and content.
        2. A hierarchical and detailed table of contents if the document has structure. No need to provide table of contents if there is no structure.

        The summary will be used to help contextualize individual chunks of this document for search and retrieval purposes.
        """
        )

        try:
            user_request = ModelRequest.user_text_prompt(SUMMARY_PROMPT)
            user_request.instructions = (
                "You are a document analysis assistant. Create comprehensive yet concise summaries."
            )

            response = await model_request(
                model=self.openai_model,
                messages=[user_request],
                model_settings=ModelSettings(
                    max_tokens=2000,
                    temperature=0.3,
                ),
            )
            summary = response.parts[0].content
            return summary

        except Exception as e:
            logger.error(f"Failed to generate summary for {filename}: {e}")
            # Return a fallback summary if generation fails
            return f"Document: {filename}\n\nContent summary unavailable due to processing error."

    async def _generate_pdf_summary(self, file: UploadFile) -> str:
        """
        Generate a document summary for PDF using binary content with pydantic-ai.

        Args:
            file: PDF file to analyze

        Returns:
            Summary string with table of contents
        """
        try:
            file.file.seek(0)
            pdf_content = await file.read()
            file.file.seek(0)  # Reset for future use

            prompt_text = dedent(
                f"""You are analyzing a PDF document titled '{file.filename}'.

Your task is to create a comprehensive summary that includes:
1. A 1-4 sentence overview of what this document is about. A concise overview of the document's main purpose and content.
2. A hierarchical and detailed table of contents if the document has structure. No need to provide table of contents if it's a single page document for example.

The summary will be used to help contextualize individual chunks of this document for search and retrieval purposes."""
            )

            user_request = ModelRequest(
                parts=[
                    UserPromptPart(
                        content=[prompt_text, BinaryContent(data=pdf_content, media_type="application/pdf")]
                    ),
                ],
            )

            response = await model_request(
                model=self.openai_model,
                messages=[user_request],
                model_settings=ModelSettings(
                    max_tokens=2000,
                    temperature=0.3,
                ),
            )

            summary = response.parts[0].content
            return summary

        except Exception as e:
            logger.error(f"Failed to generate PDF summary for {file.filename}: {e}")
            # Return a fallback summary if generation fails
            return f"Document: {file.filename}\n\nPDF summary unavailable due to processing error."

    async def get_chunk_context(self, doc_summary: str, chunk: str) -> str:
        """
        Situate a chunk within the context of the document summary for better retrieval.
        Uses document summary instead of full document content for efficiency.
        """
        prompt = dedent(
            f"""<document_summary>
{doc_summary}
</document_summary>

<chunk>
{chunk}
</chunk>

Please give a short succinct context to situate this chunk within the overall document for the purposes of improving search retrieval of the chunk. Try to keep as much of the meaning of the original chunk as possible, as well as the keywords used in the original chunk. Also include the "location" of the chunk in the original document in the beginning of the context, such as the page number or section/chapter name wrt table of contents of the document_summary if it exists.
Answer only with the succinct content and nothing else. Don't mention the word 'chunk', just return the context."""
        )

        try:
            user_request = ModelRequest.user_text_prompt(prompt)
            user_request.instructions = (
                "You are a document analysis assistant. Provide concise contextual descriptions."
            )

            response = await model_request(
                model=self.openai_model,
                messages=[user_request],
                model_settings=ModelSettings(
                    max_tokens=1000,
                    temperature=0.3,
                ),
            )
            return response.parts[0].content.strip()

        except Exception as e:
            logger.error(f"Failed to situate context for chunk: {e}")
            # Return the original chunk if contextualization fails
            return chunk

    async def _contextualize_chunks(self, chunks: list[str], summary: str | None) -> list[str]:
        """Apply contextual retrieval to chunks if summary is available."""
        if not summary:
            return chunks
        semaphore = asyncio.Semaphore(INGESTION_MAX_CONCURRENCY)

        async def contextualize_chunk(chunk: str) -> str:
            if chunk and chunk.strip():
                try:
                    async with semaphore:
                        chunk_context = await self.get_chunk_context(summary, chunk)
                    return f"<context>{chunk_context}</context>\n<content>{chunk}</content>"
                except Exception as e:
                    logger.warning(f"Failed to contextualize chunk: {e}")
                    return chunk
            else:
                return chunk

        contextualized_chunks = await asyncio.gather(*[contextualize_chunk(chunk) for chunk in chunks])
        return contextualized_chunks

    async def upload_and_ingest_document(
        self,
        document_id: str | None,
        user_id: UUID,
        folder_path: str,
        file: UploadFile,
        create_folders: bool = True,
    ) -> Document:
        """Upload to S3 first, then write DB metadata, then schedule ingestion."""

        if not file.filename:
            raise HTTPException(status_code=400, detail="File must have a filename.")

        # In case folder upload (webkitdirectory) the filename is a full path
        actual_filename = Path(file.filename).name

        if not S3Folder.validate_extension(actual_filename, S3Folder.DOCUMENTS.value):
            raise HTTPException(status_code=400, detail="Unsupported file format")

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
                        await self._create_folders_recursive(session, user_id, folder_path)

                    document = await self._save_document(
                        session=session,
                        document_id=fixed_document_id,
                        user_id=user_id,
                        virtual_path=virtual_path,
                        original_file_key=original_file_key,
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

            # 3. Schedule ingestion with a short delay, it will start Celery task
            from background.tasks.document_ingestion import ingest_document_task

            ingest_document_task.apply_async(
                args=(fixed_document_id, user_id), countdown=2, task_id=f"{s3_key}-ingestion"
            )
            return document  # Return the user-facing path
        except HTTPException:
            raise
        except Exception as e:
            logger.error(e, exc_info=True)
            raise HTTPException(status_code=500, detail=f"Unexpected error during upload: {str(e)}")

    async def _save_document(
        self,
        session: AsyncSession,
        document_id: str | None,
        user_id: UUID,
        virtual_path: str,
        original_file_key: str | None = None,
    ) -> Document:
        """Save document metadata to the knowledge base document table and return document_id and s3_key."""
        if document_id:
            s3_key = self.get_document_s3_key(document_id, virtual_path)
            document_stmt = insert(KnowledgeBaseDocumentNew).values(
                id=document_id,  # Explicitly set the ID
                user_id=user_id,
                virtual_path=virtual_path,
                s3_key=s3_key,
                original_file_key=original_file_key,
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
            s3_key = self.get_document_s3_key(created_document_id, virtual_path)
            _ = await session.execute(
                update(KnowledgeBaseDocumentNew)
                .where(KnowledgeBaseDocumentNew.id == created_document_id)
                .values(s3_key=s3_key)
            )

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

    async def _save_chunks(
        self,
        document_id: str,
        contents: list[str],
        embeddings: list[np.ndarray],
        summary: str | None = None,
        html_contents: list[str] | None = None,
    ) -> None:
        """Save document chunks with embeddings, FTS, and optional node IDs to the chunk table, and optionally save document summary."""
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

                        html_content_chunk = html_contents[i] if html_contents else None

                        chunk_rows.append(
                            {
                                "knowledge_base_document_id": document_id,
                                "content": content_chunk,
                                "html_content": html_content_chunk,
                                "fts": fts_value,
                                "embedding": embedding_chunk,
                                "chunk_index": i,
                            }
                        )

                    await session.execute(insert(Chunk).values(chunk_rows))

                # Update document status to success and save summary if provided
                update_values: dict[str, Any] = {"ingestion_status": IngestionStatus.success}
                if summary is not None:
                    update_values["summary"] = summary

                await session.execute(
                    update(KnowledgeBaseDocumentNew)
                    .where(KnowledgeBaseDocumentNew.id == document_id)
                    .values(**update_values)
                )
            except Exception:
                logger.error(f"Failed to ingest chunks for document_id {document_id}")
                raise

    async def ingest_document(self, document_id: str, user_id: str) -> None:
        """Process and ingest a document into the knowledge base architecture.
        The document metadata should already exist in the database."""

        try:
            logger.info(f"Getting document content for document_id {document_id}")
            # Update document status to ingesting
            async with get_db_session() as session:
                document_path, document_content = await self.get_document_content(
                    user_id=user_id, session=session, document_id=document_id
                )
                filename = Path(document_path).name
                file = UploadFile(filename=filename, file=BytesIO(document_content))

                file_ext = Path(filename).suffix.lower()
                await session.execute(
                    update(KnowledgeBaseDocumentNew)
                    .where(KnowledgeBaseDocumentNew.id == document_id)
                    .values(ingestion_status=IngestionStatus.ingesting)
                )

            logger.info(f"Processing document {document_id}")
            summary = None
            if file_ext == ".pdf":  # as images and extracted text
                extracted_contents = await extract_images(file)
                base64_uris = [image_bytes_to_base64_uri(image_bytes) for image_bytes in extracted_contents]

                splitted_chunks = []
                # TODO: use LLM api to extract text from PDF because text extraction doesn't work for scanned PDFs
                for i in range(len(extracted_contents)):
                    page_text = await extract_text_from_pdf(file, page_numbers=[i])
                    splitted_chunks.append(page_text)

                summary = await self._generate_pdf_summary(file)
                contextualized_chunks = await self._contextualize_chunks(splitted_chunks, summary)
                embeddings = await self._embed_with_batching(input=base64_uris, input_type="image")
            elif file_ext == f".{TyceFile.Document}":
                extracted_html = await self.file_extraction.extract_html(file)
                extracted_html = f"<h1>{file.filename}</h1>\n\n{extracted_html}"

                html_splitter = CustomHTMLSplitter(min_chunk_size=500)
                html_chunks = html_splitter.split(extracted_html)
                html_chunks = html_chunks[:MAX_COHERE_BATCH_SIZE]  # TODO: remove this to allow all chunks

                # convert HTML chunks to markdown for embedding and for re-ranking later
                markdown_chunks: list[str] = []
                for html_chunk in html_chunks:
                    markdown_chunk = html_splitter.convert_html_to_markdown(html_chunk)
                    markdown_chunks.append(markdown_chunk)

                contextualized_chunks = await self._contextualize_chunks(markdown_chunks, summary)
                embeddings = await self._embed_with_batching(input=contextualized_chunks, input_type="search_document")
            else:  # as markdown
                extracted_markdown = await self.file_extraction.extract_markdown_from_file(file)
                extracted_markdown = f"# {file.filename}\n\n{extracted_markdown}"
                splitted_chunks = await self.file_extraction.split_into_chunks(extracted_markdown)
                splitted_chunks = splitted_chunks[:MAX_COHERE_BATCH_SIZE]  # TODO: remove this to allow all chunks

                summary = await self._generate_document_summary(extracted_markdown, file.filename)
                contextualized_chunks = await self._contextualize_chunks(splitted_chunks, summary)
                embeddings = await self._embed_with_batching(input=contextualized_chunks, input_type="search_document")

            html_chunks_to_save = html_chunks if file_ext == f".{TyceFile.Document}" else None
            logger.info(f"Saving chunks for document {document_id}")
            await self._save_chunks(document_id, contextualized_chunks, embeddings, summary, html_chunks_to_save)

        except Exception as e:
            await self._update_document_status(document_id, IngestionStatus.failed)
            logger.error(f"Failed to ingest document {document_id}: {e}")
            # Document has been deleted by the user, so we can ignore the ForeignKeyViolation
            if isinstance(e, IntegrityError) and isinstance(e.orig, ForeignKeyViolation):
                logger.warning(f"Document {document_id} does not exist")
                return
            sentry_sdk.capture_exception(e)
            raise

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

    async def delete_document(self, session: AsyncSession, user_id: UUID, document_ids: list[str]) -> list[str]:
        """Delete a document or folder from the knowledge base tables by document_id."""
        try:
            query = (
                delete(KnowledgeBaseDocumentNew)
                .where(KnowledgeBaseDocumentNew.user_id == user_id, KnowledgeBaseDocumentNew.id.in_(document_ids))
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
                    .where(KnowledgeBaseDocumentNew.user_id == user_id, or_(*conditions))
                    .returning(KnowledgeBaseDocumentNew)
                )
                deleted_documents = await session.scalars(folder_query)
                s3_keys.extend([doc.s3_key for doc in deleted_documents if doc.s3_key is not None])

            return s3_keys
        except Exception as e:
            logger.error(f"Error deleting from database for document_ids {document_ids}: {e}", exc_info=True)
            raise e

    async def create_folder(self, user_id: UUID, path: str, recursive: bool = False) -> tuple[str, str]:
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

    def _build_bulk_folder_insert_stmt(self):
        return """
        WITH input_paths AS (
            SELECT DISTINCT UNNEST(CAST(:paths AS text[])) AS virtual_path
        ),
        ins AS (
            INSERT INTO knowledge_base_document_new
                (user_id, virtual_path, s3_key, ingestion_status, created_at, updated_at)
            SELECT :user_id, p.virtual_path, NULL, NULL, now(), now()
            FROM input_paths p
            WHERE NOT EXISTS (
                SELECT 1
                FROM knowledge_base_document_new k
                WHERE k.user_id = :user_id
                AND k.virtual_path = p.virtual_path
            )
            RETURNING id, virtual_path
        )
        SELECT id, virtual_path FROM ins;
        """

    async def create_bulk_folders(self, user_id: UUID, folders: list[str]) -> list[CreateFolderResponse]:
        paths_to_create = all_ancestor_dirs(folders)
        async with get_db_session() as session:
            insert_stmt = text(self._build_bulk_folder_insert_stmt())
            result = await session.execute(insert_stmt, {"paths": paths_to_create, "user_id": user_id})
            result = result.mappings().all()
        return [CreateFolderResponse(folder_id=str(row.id), virtual_path=row.virtual_path) for row in result]

    async def _create_folders_recursive(self, session: AsyncSession, user_id: UUID, target_path: str) -> None:
        """Create all folders in the path recursively, including the target folder."""
        if not target_path or target_path == S3Folder.DOCUMENTS.value or target_path == f"{S3Folder.DOCUMENTS.value}/":
            return

        # Ensure target_path ends with "/" for folder
        if not target_path.endswith("/"):
            target_path += "/"

        path_obj = Path(target_path.rstrip("/"))

        # Safety check: ensure the path is actually under the documents folder
        if not path_obj.is_relative_to(S3Folder.DOCUMENTS.value):
            raise HTTPException(status_code=400, detail=f"Path '{target_path}' is not within the documents folder")

        folders_to_create = []
        max_iterations = 20  # Safety limit to prevent infinite loops
        iterations = 0

        # Build list of all folder paths that need to exist
        current_path = path_obj
        while current_path != Path(S3Folder.DOCUMENTS.value):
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

    async def get_document_by_id(
        self, user_id: UUID, session: AsyncSession, document_id: str
    ) -> KnowledgeBaseDocumentNew | None:
        """Get a document by its ID and validate user access."""
        query = select(KnowledgeBaseDocumentNew).where(
            KnowledgeBaseDocumentNew.id == document_id, KnowledgeBaseDocumentNew.user_id == user_id
        )
        return await session.scalar(query)

    async def update_last_opened(self, user_id: UUID, session: AsyncSession, document_id: str):
        """Update the last_opened_at timestamp for a document without changing updated_at."""
        update_stmt = (
            update(KnowledgeBaseDocumentNew)
            .where(KnowledgeBaseDocumentNew.id == document_id, KnowledgeBaseDocumentNew.user_id == user_id)
            .values(
                last_opened_at=datetime.now(), updated_at=KnowledgeBaseDocumentNew.updated_at  # preserve updated_at
            )
        )
        await session.execute(update_stmt)

    async def get_document_content(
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

    async def _llm_rerank_documents(
        self, documents: list[dict], query_text: str
    ) -> list[KnowledgeBaseDocumentResponse]:
        """
        Custom re-ranking step using GPT-4.1 LLM to refine the final list of documents using chunks and summaries.

        Args:
            documents: List of document mappings with chunks and summaries from the hybrid search
            query_text: Original search query

        Returns:
            Re-ranked list of documents with chunks
        """
        prompt_template = Template(
            """
<retrieved_documents>
{%- for doc in documents %}
    <document id="{{ doc.id }}" filename="{{ doc.file_name }}">
        <summary>{{ doc.summary }}</summary>
        {%- for chunk in doc.chunks %}
        <chunk>{{ chunk }}</chunk>
        {%- endfor %}
    </document>
{%- endfor %}
</retrieved_documents>

<query>
{{ query }}
</query>
I provided you with documents that have summaries and individual chunks from an external search system. Each chunk already contains contextual information in the format <context>...</context> and actual chunk content from the document as <content>...</content>. Each chunk is prefixed with <chunk_index>X</chunk_index> where X is the index of the chunk in the original document, which starts from 0 and indicates the order and position of the chunk within the original full document. Chunks are approximately of size {{num_chunk_sentences}} sentences.

I want you to only keep the documents that are relevant to the user's query. Return the ids of the documents that are relevant to the user's query, you can discard the rest. Even if a document has a small amount of content that is highly relevant (e.g. a sentence or even a keyword), then you should still keep it. The ids must be ordered by relevance to the user's query, the most relevant document must be in the beginning of the list and least relevant in the end.
"""
        )

        prompt = prompt_template.render(
            documents=documents,
            query=query_text,
            num_chunk_sentences=self.file_extraction.num_chunk_sentences,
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

        # Convert to the new response format
        ranked_documents = []
        for doc_id in ranked_document_ids:
            if doc_id in doc_map:
                doc = doc_map[doc_id]
                ranked_documents.append(
                    KnowledgeBaseDocumentResponse(
                        file_path=doc["file_path"],
                        id=doc["id"],
                        score=doc["max_score"],
                        file_name=doc["file_name"],
                        summary=doc["summary"],
                        chunks=doc["chunks"],
                    )
                )

        return ranked_documents

    def _knowledge_base_cte(self) -> str:
        return """
        SELECT *
        FROM knowledge_base_document_new
        WHERE user_id = :user_id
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
             fused_chunks AS ({self._chunk_fusion_rrf_cte()}),
             top_documents AS ({self._top_documents_by_chunk_score_cte()})
        {self._final_select()}
        """

    async def search_documents(
        self, user_id: UUID, session: AsyncSession, query: SearchKnowledgeBaseRequest
    ) -> SearchKnowledgeBaseResponse:
        """
        Hybrid search with chunking and re-ranking:
        1) Fetch n relevant documents
          (i) Fetch k closest semantic chunks to the query embedding
          (ii) Fetch k closest keyword chunks to the query
          (iii) Fuse/merge chunks with RRF -> multiple chunks per document with scores
        2) Return chunks directly with document information and summaries. document.score is the max-scoring chunk score.
        3) Rerank documents with LLM using chunks and document summaries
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
        chunks_result = await session.execute(
            hybrid_query,
            {
                "query": query.query_text,
                "query_embedding": query_embedding,
                "k": self.k,
                "user_id": user_id,
                "chunks_limit": self.chunks_limit,
                "final_doc_limit": max(3, query.max_num_documents * 2),  # number of top documents to fetch
                "path_prefixes": [(p + "%") for p in query.path_prefixes],
            },
        )

        chunk_rows = chunks_result.mappings().all()
        chunk_rows = [ChunkSearchResult(**row) for row in chunk_rows]
        if not chunk_rows:
            logger.info("No chunks found in hybrid search")
            return SearchKnowledgeBaseResponse(documents=[])

        # Group chunks by document (done in SQL, just need to parse results)
        documents_with_chunks = self._parse_chunk_results(chunk_rows)
        if not documents_with_chunks:
            logger.info("No documents with chunks found")
            return SearchKnowledgeBaseResponse(documents=[])

        reranked_documents = await self._llm_rerank_documents(documents_with_chunks, query.query_text)
        ranked_documents = reranked_documents[: query.max_num_documents]
        final_documents = self._replace_with_html_chunks(ranked_documents, documents_with_chunks)

        return SearchKnowledgeBaseResponse(documents=final_documents)

    def _replace_with_html_chunks(
        self, ranked_documents: list[KnowledgeBaseDocumentResponse], documents_with_chunks: list[dict]
    ) -> list[KnowledgeBaseDocumentResponse]:
        """Replace markdown chunks with HTML chunks for Tyce documents after re-ranking."""
        html_chunks_map = {}
        for doc in documents_with_chunks:
            if "html_chunks" in doc:
                html_chunks_map[doc["id"]] = doc["html_chunks"]

        final_documents = []
        for ranked_doc in ranked_documents:
            if ranked_doc.id in html_chunks_map:
                updated_doc = KnowledgeBaseDocumentResponse(
                    file_path=ranked_doc.file_path,
                    id=ranked_doc.id,
                    score=ranked_doc.score,
                    file_name=ranked_doc.file_name,
                    summary=ranked_doc.summary,
                    chunks=html_chunks_map[ranked_doc.id],  # Replace with HTML chunks for Tyce documents
                )
                final_documents.append(updated_doc)
            else:
                # Keep original chunks for non-Tyce documents
                final_documents.append(ranked_doc)

        return final_documents

    def _parse_chunk_results(self, chunk_rows: list[ChunkSearchResult]) -> list[dict]:
        """Parse chunk results into documents with chunks. SQL already handles grouping and sorting."""
        if not chunk_rows:
            return []

        documents_map = {}
        for row in chunk_rows:
            doc_id = row.doc_id

            if doc_id not in documents_map:
                documents_map[doc_id] = {
                    "id": doc_id,
                    "file_path": row.virtual_path,
                    "file_name": Path(row.virtual_path).name,
                    "summary": row.summary or "",
                    "chunks": [],
                    "max_score": row.doc_score,
                }

            # Add chunk content with chunk_index if it exists (PDF chunks might not have content)
            # Always use markdown content (row.content) for re-ranking, store HTML separately for tc documents
            if row.content:
                chunk_with_index = (
                    f"<chunk_index>{row.chunk_index}</chunk_index>\n" f"<chunk_content>{row.content}</chunk_content>"
                )
                documents_map[doc_id]["chunks"].append(chunk_with_index)

                if "html_chunks" not in documents_map[doc_id]:
                    documents_map[doc_id]["html_chunks"] = []

                # Store HTML chunks separately for tc documents to use after re-ranking
                if row.html_content:
                    html_chunk_with_index = (
                        f"<chunk_index>{row.chunk_index}</chunk_index>\n"
                        f"<chunk_content>\n{row.html_content}\n</chunk_content>"
                    )
                    documents_map[doc_id]["html_chunks"].append(html_chunk_with_index)

        documents_list = list(documents_map.values())
        return documents_list

    async def list_documents(
        self,
        user_id: UUID,
        session: AsyncSession,
        sort_by: ListDocumentsSortBy | None = None,
        order: OrderDirection = OrderDirection.DESC,
        limit: int | None = None,
        include_folders: bool = True,
        include_pending: bool = True,
        query: str | None = None,
        path: str | None = None,
        depth: int | None = 1,
    ) -> list[FileResponse]:
        """Lists documents for a user with sorting, ordering, and limiting."""
        stmt = select(KnowledgeBaseDocumentNew).where(KnowledgeBaseDocumentNew.user_id == user_id)

        if path:
            stmt = stmt.where(KnowledgeBaseDocumentNew.virtual_path.regexp_match(f"^{Path(path)}/"))
            if depth:
                depth += path.count("/")

        if query:
            stmt = stmt.where(KnowledgeBaseDocumentNew.virtual_path.regexp_match(f"[^/]*{query}[^/]*/?$", "i"))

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

        if sort_by:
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

        logger.warning("")
        logger.warning(str(stmt))
        logger.warning("")
        result = await session.execute(stmt)
        documents_orm = list(result.scalars().all())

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
                    size=0,  # We don't store file size in the database
                    isFolder=doc.is_folder,
                    isIngested=doc.ingestion_status == IngestionStatus.success if doc.ingestion_status else None,
                    createdAt=doc.created_at,
                    updatedAt=doc.updated_at,
                    lastOpenedAt=doc.last_opened_at,
                )
            )
        logger.warning("Length: " + str(len(documents)))

        return documents

    async def list_by_path(
        self,
        user_id: UUID,
        session: AsyncSession,
        path: str,
        include_folders: bool = True,
        depth: int = 1,
    ) -> list[FileResponse]:
        """Lists files and folders in a specific path (non-recursive)."""

        query_path = Path(path)

        stmt = select(KnowledgeBaseDocumentNew).where(KnowledgeBaseDocumentNew.user_id == user_id)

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
                    size=0,  # We don't store file size in the database
                    isFolder=doc.is_folder,
                    isIngested=doc.ingestion_status == IngestionStatus.success if doc.ingestion_status else None,
                    createdAt=doc.created_at,
                    updatedAt=doc.updated_at,
                    lastOpenedAt=doc.last_opened_at,
                )
            )

        return items

    async def rename_document_or_folder(
        self,
        session: AsyncSession,
        user_id: UUID,
        document_id: str,
        new_virtual_path: str,
    ):
        """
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

    async def download_documents(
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
