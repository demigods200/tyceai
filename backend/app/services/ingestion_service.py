import asyncio
import logging
import re
from io import BytesIO
from pathlib import Path
from textwrap import dedent
from typing import Any
from uuid import UUID

import boto3
import numpy as np
import sentry_sdk
from fastapi import HTTPException, UploadFile
from httpx import AsyncClient
from psycopg.errors import ForeignKeyViolation
from pydantic_ai import Agent, TextPart
from pydantic_ai.direct import model_request
from pydantic_ai.messages import BinaryContent, ModelRequest, UserPromptPart
from pydantic_ai.models.openai import OpenAIChatModel
from pydantic_ai.providers.openai import OpenAIProvider
from pydantic_ai.settings import ModelSettings
from sqlalchemy import delete, insert, select, text, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.db.models import Chunk, IngestionStatus, KnowledgeBaseDocumentNew
from app.db.session import AsyncSessionLocal, get_db_session
from app.models.document import (
    ChunkMetadata,
    ExtractedChunk,
    MarkdownExtractionResponse,
    TableOfContentsResponse,
    TocEntryWithRange,
    create_batch_extraction_model,
)
from app.services.file_extraction_service import FileExtraction
from app.utils.clients import create_retrying_client
from app.utils.constants import PDF_PAGE_BATCH_SIZE
from app.utils.documents import (
    compress_pdf_bytes,
    extract_images,
    image_bytes_to_base64_uri,
    is_pdf_likely_too_slow,
    is_tc_likely_too_slow,
)
from app.utils.embedding import embed_with_batching
from app.utils.files import TyceFile
from app.utils.splitter import CustomHTMLSplitter

logging.basicConfig(level=logging.INFO)

logger = logging.getLogger(__name__)


class IngestionService:
    semaphore: asyncio.Semaphore
    file_extraction: FileExtraction
    openai_model: OpenAIChatModel

    def __init__(
        self,
        semaphore: asyncio.Semaphore,
        file_extraction: FileExtraction | None = None,
        http_client: AsyncClient | None = None,
    ):
        if not file_extraction:
            file_extraction = FileExtraction()
        if not http_client:
            http_client = create_retrying_client()
        self.file_extraction = file_extraction
        self.openai_nano_model = OpenAIChatModel(
            "gpt-4.1-nano",
            provider=OpenAIProvider(http_client=http_client),
        )
        self.openai_mini_model = OpenAIChatModel(
            "gpt-4.1-mini",
            provider=OpenAIProvider(http_client=http_client),
        )
        self.semaphore = semaphore

        s3 = boto3.resource("s3", endpoint_url=settings.s3_endpoint)
        self.bucket = s3.Bucket(settings.s3_bucket_name)

    async def ingest_document(self, document_id: str, user_id: str) -> None:
        """Process and ingest a document into the knowledge base architecture.
        The document metadata should already exist in the database."""

        try:
            logger.info(f"Getting document content for document_id {document_id}")
            compression_task = None
            # Update document status to ingesting
            async with AsyncSessionLocal.begin() as session:
                if await self._get_ingestion_status(document_id, session) not in [
                    IngestionStatus.pending,
                    IngestionStatus.failed,
                ]:
                    logger.info(f"Document {document_id} is already ingested.")
                    return

                document_path, document_content = await self.get_document_content(
                    user_id=UUID(user_id), session=session, document_id=document_id
                )
                if document_content is None:
                    raise ValueError(f"Document {document_id} has no content and cannot be ingested")

                filename = Path(document_path).name
                file_ext = Path(filename).suffix.lower()

                # Compress PDFs in parallel. Use the original content for ingestion
                if file_ext == ".pdf":
                    doc_query = select(KnowledgeBaseDocumentNew).where(KnowledgeBaseDocumentNew.id == document_id)
                    document = await session.scalar(doc_query)
                    if document and document.s3_key and not document.original_file_key:
                        compression_task = asyncio.create_task(
                            self._compress_and_store_pdf(document_content, filename, document_id, document.s3_key)
                        )
                    elif document and document.original_file_key:
                        logger.info(
                            f"Skipping compression for {document_id} - already compressed (original_file_key exists)"
                        )

                file = UploadFile(filename=filename, file=BytesIO(document_content))

                await session.execute(
                    update(KnowledgeBaseDocumentNew)
                    .where(KnowledgeBaseDocumentNew.id == document_id)
                    .values(ingestion_status=IngestionStatus.ingesting)
                )

            logger.info(f"Processing document {document_id}")
            summary = None
            visual_embeddings = None
            is_long_document = False
            extracted_chunks: list[ExtractedChunk] | None = None
            if file_ext == ".pdf":  # as images and extracted text
                extracted_contents = await extract_images(file)
                base64_uris = [image_bytes_to_base64_uri(image_bytes) for image_bytes in extracted_contents]

                # Batch processing for cost reduction
                total_pages = len(extracted_contents)
                batches: list[list[tuple[bytes, int]]] = []
                for i in range(0, total_pages, PDF_PAGE_BATCH_SIZE):
                    batch_end = min(i + PDF_PAGE_BATCH_SIZE, total_pages)
                    batch = [(extracted_contents[j], j + 1) for j in range(i, batch_end)]  # page_number is 1-indexed
                    batches.append(batch)

                logger.info(
                    f"Processing {total_pages} pages in {len(batches)} batches " f"(batch_size={PDF_PAGE_BATCH_SIZE})"
                )

                batch_results = await asyncio.gather(
                    *[self._extract_markdown_from_images_batch(batch, total_pages) for batch in batches]
                )
                extracted_chunks = [chunk for batch_result in batch_results for chunk in batch_result]
                is_long_document = is_pdf_likely_too_slow(document_content)
                summary = await self._generate_pdf_summary(file)
                contextualized_chunks = await self._contextualize_chunks(extracted_chunks, summary)
                embeddings = await embed_with_batching(input=contextualized_chunks, input_type="search_document")
                visual_embeddings = await embed_with_batching(input=base64_uris, input_type="image")
            elif file_ext == f".{TyceFile.Document}":
                extracted_html = await self.file_extraction.extract_html(file)
                extracted_html = f"<h1>{file.filename}</h1>\n\n{extracted_html}"

                html_splitter = CustomHTMLSplitter(min_chunk_size=500)
                html_chunks = html_splitter.split(extracted_html)

                # convert HTML chunks to markdown for embedding and for re-ranking later
                markdown_chunks: list[str] = []
                for html_chunk in html_chunks:
                    markdown_chunk = html_splitter.convert_html_to_markdown(html_chunk)
                    markdown_chunks.append(markdown_chunk)

                is_long_document = is_tc_likely_too_slow("\n".join(markdown_chunks))
                summary = await self._generate_document_summary("\n".join(markdown_chunks), file.filename or "Unknown")
                extracted_chunks = [
                    ExtractedChunk(content=chunk, metadata=ChunkMetadata()) for chunk in markdown_chunks
                ]
                contextualized_chunks = await self._contextualize_chunks(extracted_chunks, summary)
                embeddings = await embed_with_batching(input=contextualized_chunks, input_type="search_document")
            else:  # as markdown
                extracted_markdown = await self.file_extraction.extract_markdown_from_file(file)
                extracted_markdown = f"# {file.filename}\n\n{extracted_markdown}"
                splitted_chunks = await self.file_extraction.split_into_chunks(extracted_markdown)
                summary = await self._generate_document_summary(extracted_markdown, file.filename or "Unknown")
                extracted_chunks = [
                    ExtractedChunk(content=chunk, metadata=ChunkMetadata()) for chunk in splitted_chunks
                ]
                contextualized_chunks = await self._contextualize_chunks(extracted_chunks, summary)
                embeddings = await embed_with_batching(input=contextualized_chunks, input_type="search_document")

            html_chunks_to_save = html_chunks if file_ext == f".{TyceFile.Document}" else None
            logger.info(f"Saving chunks for document {document_id}")
            await self._save_chunks(
                document_id,
                contextualized_chunks,
                embeddings,
                visual_embeddings,
                summary,
                html_chunks_to_save,
                extracted_chunks,
            )
            async with AsyncSessionLocal.begin() as session:
                await session.execute(
                    update(KnowledgeBaseDocumentNew)
                    .where(KnowledgeBaseDocumentNew.id == document_id)
                    .values(is_long_document=is_long_document)
                )

        except Exception as e:
            await self._update_document_status(document_id, IngestionStatus.failed)
            logger.error(f"Failed to ingest document {document_id}: {e}")
            # Document has been deleted by the user, so we can ignore the ForeignKeyViolation
            if isinstance(e, IntegrityError) and isinstance(e.orig, ForeignKeyViolation):
                logger.warning(f"Document {document_id} does not exist")
                return
            sentry_sdk.capture_exception(e)
            raise

        finally:
            if compression_task:
                try:
                    await compression_task
                except Exception as compression_error:
                    logger.error(
                        f"Compression task failed for {document_id}, but ingestion succeeded: {compression_error}"
                    )

    async def _compress_and_store_pdf(
        self, document_content: bytes, filename: str, document_id: str, s3_key: str
    ) -> None:
        """Background task to compress PDF and store both original and compressed versions in S3."""
        try:
            compressed_content, was_compressed, compression_info = compress_pdf_bytes(document_content, filename)
            if was_compressed:
                logger.info(f"PDF compression for {document_id}: {compression_info}")
                original_s3_key = f"original_{s3_key}"
                # Store original file in S3
                orig_s3_object = self.bucket.Object(original_s3_key)
                orig_s3_object.put(Body=document_content)

                # Replace with compressed file in S3
                s3_object = self.bucket.Object(s3_key)
                s3_object.put(Body=compressed_content)

                logger.info(f"Stored original at {original_s3_key} and compressed at {s3_key}")

                # Update database with original_file_key
                async with get_db_session() as session:
                    await session.execute(
                        update(KnowledgeBaseDocumentNew)
                        .where(KnowledgeBaseDocumentNew.id == document_id)
                        .values(original_file_key=original_s3_key)
                    )
            else:
                logger.info(f"PDF compression skipped for {document_id}: {compression_info}")

        except Exception as e:
            logger.error(f"Error in background PDF compression task for {document_id}: {e}")
            sentry_sdk.capture_exception(e)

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
            raise HTTPException(
                status_code=404,
                detail="Document not found or you don't have access to it",
            )

        document_path = document.virtual_path
        document_bytes = None
        if document.s3_key:
            try:
                s3_object = self.bucket.Object(document.s3_key)
                file_response = s3_object.get()
                document_bytes = file_response["Body"].read()
            except Exception as e:
                logger.error(f"Error fetching document content for {document_id}: {e}")
                raise HTTPException(status_code=500, detail=f"Failed to fetch document content: {e}")

        return document_path, document_bytes

    async def get_chunk_context(self, doc_summary: str, chunk: str) -> str:
        """
        Situate a chunk within the context of the document summary for better retrieval.
        Uses document summary instead of full document content for efficiency.
        """
        prompt = dedent(
            f"""
            <document_summary>
            {doc_summary}
            </document_summary>

            <chunk>
            {chunk}
            </chunk>

            Please give a short succinct context to situate this chunk within the overall document for the purposes of improving search retrieval of the chunk. Try to keep as much of the meaning of the original chunk as possible, as well as the keywords used in the original chunk. Also include the "location" of the chunk in the original document in the beginning of the context, such as the page number or section/chapter name wrt table of contents of the document_summary if it exists.
            Answer only with the succinct content and nothing else. Don't mention the word 'chunk', just return the context.
            """
        )

        try:
            user_request = ModelRequest.user_text_prompt(prompt)
            user_request.instructions = (
                "You are a document analysis assistant. Provide concise contextual descriptions."
            )

            response = await model_request(
                model=self.openai_nano_model,
                messages=[user_request],
                model_settings=ModelSettings(
                    max_tokens=1000,
                    temperature=0.3,
                ),
            )
            if isinstance(response.parts[0], TextPart):
                return response.parts[0].content.strip()
            raise ValueError(f"Unexpected response type: {type(response.parts[0])}")

        except Exception as e:
            logger.error(f"Failed to situate context for chunk: {e}")
            return chunk

    async def _run_batch_extraction(
        self,
        user_prompt_content: list[BinaryContent],
        batch_instructions: str,
        batch_size: int,
    ) -> list[MarkdownExtractionResponse]:
        """Run batch extraction with retry on failure."""
        BatchModel = create_batch_extraction_model(batch_size)
        batch_agent = Agent(
            model=self.openai_mini_model,
            model_settings=ModelSettings(max_tokens=4000 * PDF_PAGE_BATCH_SIZE, parallel_tool_calls=False),
            output_type=BatchModel,
            output_retries=3,
        )
        try:
            async with self.semaphore:
                result = await batch_agent.run(
                    user_prompt=[f"Extract from ALL {batch_size} pages.", *user_prompt_content],
                    instructions=batch_instructions,
                )
            # Extract pages from dynamic model fields
            pages = [getattr(result.output, f"page_{i}") for i in range(batch_size)]
        except Exception as e:
            logger.error(f"{type(e).__name__}: Failed to run batch extraction: {e}")
            raise
        return pages

    async def _extract_markdown_from_images_batch(
        self,
        images_with_pages: list[tuple[bytes, int]],
        total_pages: int,
    ) -> list[ExtractedChunk]:
        """
        Extract markdown from multiple images in a single API call using batch processing.

        Args:
            images_with_pages: List of tuples (image_bytes, page_number) to process together
            total_pages: Total number of pages in the document (for page info)

        Returns:
            List of ExtractedChunk objects, one per image, in the same order as input
        """

        batch_size = len(images_with_pages)

        batch_instructions = (
            f"Processing BATCH of {batch_size} pages. "
            f"Return results for ALL {batch_size} pages: page_0 through page_{batch_size - 1}."
        )

        user_prompt_content: list[BinaryContent] = [
            BinaryContent(data=image_bytes, media_type="image/jpeg") for image_bytes, _ in images_with_pages
        ]

        try:
            pages = await self._run_batch_extraction(user_prompt_content, batch_instructions, batch_size)

            extracted_chunks: list[ExtractedChunk] = []
            for page_result, (_, page_number) in zip(pages, images_with_pages):
                inferences_text = ""
                if page_result.inferences:
                    inferences_text = "- " + "\n- ".join(page_result.inferences)

                is_visual = page_result.metadata.text_sufficient == "NO"

                chunk_metadata = ChunkMetadata(
                    inferences=inferences_text,
                    is_visual=is_visual,
                    visual_complexity=page_result.metadata.visual_complexity,
                    raw=f"visual_complexity: {page_result.metadata.visual_complexity}\n"
                    f"reason: {page_result.metadata.reason}\n"
                    f"text_sufficient: {page_result.metadata.text_sufficient}",
                )

                page_info = f"## Page {page_number}/{total_pages}:\n" if total_pages else f"## Page {page_number}:\n"

                extracted_chunks.append(
                    ExtractedChunk(
                        content=f"{page_info}{page_result.markdown_content}",
                        metadata=chunk_metadata,
                    )
                )

            return extracted_chunks

        except Exception as e:
            page_numbers = [page_num for _, page_num in images_with_pages]
            logger.warning(
                f"Batch extraction failed for pages {page_numbers}: {e}\n" "Falling back to individual page processing"
            )

            # Process sequentially to avoid overwhelming the API with concurrent requests
            fallback_results: list[ExtractedChunk] = []
            for image_bytes, page_num in images_with_pages:
                result = await self._extract_markdown_from_image(image_bytes, page_num, total_pages)
                fallback_results.append(result)
            return fallback_results

    async def _extract_markdown_from_image(
        self,
        image: bytes,
        page_number: int | None = None,
        total_pages: int | None = None,
    ) -> ExtractedChunk:
        """
        Extracts text content from an image using LLM with structured output.
        Used as fallback for batch processing if it fails.
        Args:
            image: Raw image bytes to analyze
            page_number: Optional page number
            total_pages: Optional total page count

        Returns:
            ExtractedChunk with content (markdown) and metadata.
        """
        image_extraction_agent = Agent(
            model=self.openai_mini_model,
            model_settings=ModelSettings(max_tokens=4000, parallel_tool_calls=False),
            output_type=MarkdownExtractionResponse,
            output_retries=3,
        )
        async with self.semaphore:
            result = await image_extraction_agent.run(
                user_prompt=["Extract from this image.", BinaryContent(data=image, media_type="image/jpeg")],
            )

        response: MarkdownExtractionResponse = result.output
        inferences_text = ""
        if response.inferences:
            inferences_text = "- " + "\n- ".join(response.inferences)

        is_visual = response.metadata.text_sufficient == "NO"

        chunk_metadata = ChunkMetadata(
            inferences=inferences_text,
            is_visual=is_visual,
            visual_complexity=response.metadata.visual_complexity,
            raw=f"visual_complexity: {response.metadata.visual_complexity}\nreason: {response.metadata.reason}\ntext_sufficient: {response.metadata.text_sufficient}",
        )

        if page_number and total_pages:
            page_info = f"## Page {page_number}/{total_pages}:\n"
        elif page_number:
            page_info = f"## Page {page_number}:\n"
        else:
            page_info = ""

        return ExtractedChunk(
            content=f"{page_info}{response.markdown_content}",
            metadata=chunk_metadata,
        )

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
                model=self.openai_nano_model,
                messages=[user_request],
                model_settings=ModelSettings(
                    max_tokens=2000,
                    temperature=0.3,
                ),
            )
            if isinstance(response.parts[0], TextPart):
                summary = response.parts[0].content
                return summary

            raise ValueError(f"Unexpected response type: {type(response.parts[0])}")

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
                f"""
                You are analyzing a PDF document titled '{file.filename}'.

                Your task is to create a comprehensive summary that includes:
                1. A 1-4 sentence overview of what this document is about. A concise overview of the document's main purpose and content.
                2. A hierarchical and detailed table of contents if the document has structure. No need to provide table of contents if it's a single page document for example.

                The summary will be used to help contextualize individual chunks of this document for search and retrieval purposes.
                """
            )

            user_request = ModelRequest(
                parts=[
                    UserPromptPart(
                        content=[
                            prompt_text,
                            BinaryContent(data=pdf_content, media_type="application/pdf"),
                        ]
                    ),
                ],
            )

            response = await model_request(
                model=self.openai_nano_model,
                messages=[user_request],
                model_settings=ModelSettings(
                    max_tokens=2000,
                    temperature=0.3,
                ),
            )
            if isinstance(response.parts[0], TextPart):
                summary = response.parts[0].content
                return summary

            raise ValueError(f"Unexpected response type: {type(response.parts[0])}")

        except Exception as e:
            logger.error(f"Failed to generate PDF summary for {file.filename}: {e}")
            # Return a fallback summary if generation fails
            return f"Document: {file.filename}\n\nPDF summary unavailable due to processing error."

    async def _contextualize_chunks(self, pages: list[ExtractedChunk], summary: str | None) -> list[str]:
        """Apply contextual retrieval to chunks if summary is available."""
        if not summary:
            return [page.content for page in pages]

        async def contextualize_chunk(page: ExtractedChunk) -> str:
            if page.content and page.content.strip():
                async with self.semaphore:
                    try:
                        chunk_context = await self.get_chunk_context(summary, page.content)

                        inferences = page.metadata.inferences
                        return (
                            f"<context>\n{chunk_context}\n</context>\n"
                            + (f"<inferences>\n{inferences}\n</inferences>\n" if inferences.strip() else "")
                            + f"<content>\n{page.content}\n</content>"
                        )
                    except Exception as e:
                        logger.warning(f"Failed to contextualize chunk: {e}")
                        return page.content
            return page.content

        return await asyncio.gather(*[contextualize_chunk(page) for page in pages])

    async def _generate_structured_toc(
        self,
        chunk_contexts: list[str],
    ) -> list[dict[str, Any]] | None:
        """
        Generate a structured table of contents from chunk contexts.

        Args:
            chunk_contexts: List of contextualized chunk strings (already generated)

        Returns:
            Nested TOC entries as dicts, or None if generation fails
        """
        if not chunk_contexts or len(chunk_contexts) < 2:
            return None

        # Build context list with indices
        indexed_contexts = [f"Chunk {i}: {self._extract_context_summary(ctx)}" for i, ctx in enumerate(chunk_contexts)]
        contexts_text = "\n".join(indexed_contexts)
        total_chunks = len(chunk_contexts)

        prompt = dedent(
            f"""
            Analyze these {total_chunks} chunk contexts and create a table of contents.

            <chunk_contexts>
            {contexts_text}
            </chunk_contexts>
            """
        )

        toc_agent = Agent(
            model=self.openai_nano_model,
            model_settings=ModelSettings(max_tokens=2000, temperature=0.2),
            output_type=TableOfContentsResponse,
            output_retries=2,
        )

        try:
            result = await toc_agent.run(user_prompt=prompt)
            flat_entries = [entry.model_dump() for entry in result.output.entries]

            # Compute end_chunk for each entry and build nested structure
            entries_with_ranges = self._compute_toc_ranges(flat_entries, total_chunks)
            nested_toc = self._build_nested_toc(entries_with_ranges)

            return [entry.model_dump() for entry in nested_toc]
        except Exception as e:
            logger.warning(f"Failed to generate structured TOC: {e}")
            return None

    def _compute_toc_ranges(self, entries: list[dict[str, Any]], total_chunks: int) -> list[dict[str, Any]]:
        """
        Compute end_chunk for each entry based on when the next same-or-higher level section starts.

        A section ends when:
        - The next section at the same or higher level (lower number) begins
        - Or at the document end if it's the last section at that level
        """
        if not entries:
            return []

        # Sort by start_chunk to ensure document order
        sorted_entries = sorted(entries, key=lambda e: e["start_chunk"])

        result = []
        for i, entry in enumerate(sorted_entries):
            level = entry["level"]
            start = entry["start_chunk"]

            # Find end: look for next entry at same or higher level (lower number)
            end = total_chunks - 1  # Default to document end
            for j in range(i + 1, len(sorted_entries)):
                next_entry = sorted_entries[j]
                if next_entry["level"] <= level:
                    # Next section at same or higher level starts
                    end = next_entry["start_chunk"] - 1
                    break

            result.append(
                {
                    "title": entry["title"],
                    "start_chunk": start,
                    "end_chunk": max(start, end),  # Ensure end >= start
                    "level": level,
                }
            )

        return result

    def _build_nested_toc(self, entries: list[dict[str, Any]]) -> list[TocEntryWithRange]:
        """
        Build nested tree structure from flat entries with levels.

        Entries are nested based on their level - level 2 entries become children
        of the preceding level 1 entry, etc.
        """
        if not entries:
            return []

        # Sort by start_chunk
        sorted_entries = sorted(entries, key=lambda e: e["start_chunk"])

        root_entries: list[TocEntryWithRange] = []
        stack: list[tuple[int, TocEntryWithRange]] = []  # (level, entry)

        for entry in sorted_entries:
            node = TocEntryWithRange(
                title=entry["title"],
                start_chunk=entry["start_chunk"],
                end_chunk=entry["end_chunk"],
                children=[],
            )
            level = entry["level"]

            # Pop entries from stack that are at same or lower level (higher number)
            while stack and stack[-1][0] >= level:
                stack.pop()

            if stack:
                # Add as child of the top of stack
                stack[-1][1].children.append(node)
            else:
                # No parent, add to root
                root_entries.append(node)

            # Push current entry to stack
            stack.append((level, node))

        return root_entries

    def _extract_context_summary(self, contextualized_chunk: str) -> str:
        """Extract just the context portion from a contextualized chunk."""
        # Contextualized chunks have format: <context>...</context><content>...</content>
        match = re.search(r"<context>\s*(.*?)\s*</context>", contextualized_chunk, re.DOTALL)
        if match:
            return match.group(1).strip()[:200]  # Limit length
        return contextualized_chunk[:200]

    async def _save_chunks(
        self,
        document_id: str,
        contents: list[str],
        embeddings: list[np.ndarray],
        visual_embeddings: list[np.ndarray] | list[None] | None = None,
        summary: str | None = None,
        html_contents: list[str] | None = None,
        pages: list[ExtractedChunk] | None = None,
    ) -> None:
        """Save document chunks with embeddings, FTS, and optional node IDs to the chunk table, and optionally save document summary."""
        async with AsyncSessionLocal.begin() as session:
            try:
                # Delete existing chunks for this document
                await session.execute(delete(Chunk).where(Chunk.knowledge_base_document_id == document_id))

                if contents and embeddings:
                    chunk_rows = []
                    visual_embeddings = visual_embeddings or [None] * len(embeddings)
                    for i, (content_chunk, embedding_chunk, visual_embedding_chunk) in enumerate(
                        zip(contents, embeddings, visual_embeddings)
                    ):
                        # Sanitize content to remove NUL bytes (PostgreSQL text fields cannot contain them)
                        sanitized_content = content_chunk.replace("\x00", "")

                        # Compute FTS for each chunk if content exists
                        fts_value = None
                        if sanitized_content:
                            fts_result = await session.execute(
                                text("SELECT to_tsvector('english', :content)"),
                                {"content": sanitized_content},
                            )
                            fts_value = fts_result.scalar()

                        html_content_chunk = html_contents[i] if html_contents else None
                        is_visual_chunk = pages[i].metadata.is_visual if pages else False

                        chunk_rows.append(
                            {
                                "knowledge_base_document_id": document_id,
                                "content": sanitized_content,
                                "html_content": html_content_chunk,
                                "fts": fts_value,
                                "embedding": embedding_chunk,
                                "visual_embedding": visual_embedding_chunk,
                                "chunk_index": i,
                                "is_visual_chunk": is_visual_chunk,
                            }
                        )

                    await session.execute(insert(Chunk).values(chunk_rows))

                # Update document status to success and save summary if provided
                update_values: dict[str, Any] = {"ingestion_status": IngestionStatus.success}
                if summary is not None:
                    update_values["summary"] = summary.replace("\x00", "")

                await session.execute(
                    update(KnowledgeBaseDocumentNew)
                    .where(KnowledgeBaseDocumentNew.id == document_id)
                    .values(**update_values)
                )
            except Exception:
                logger.error(f"Failed to ingest chunks for document_id {document_id}")
                raise

    async def _get_ingestion_status(self, document_id: str, session: AsyncSession) -> IngestionStatus:
        document = await session.scalar(
            select(KnowledgeBaseDocumentNew).where(KnowledgeBaseDocumentNew.id == document_id)
        )
        if document is None:
            raise ValueError(f"Document with ID {document_id} not found")
        return document.ingestion_status

    async def _update_document_status(self, document_id: str, status: IngestionStatus):
        try:
            async with AsyncSessionLocal.begin() as session:
                await session.execute(
                    update(KnowledgeBaseDocumentNew)
                    .where(KnowledgeBaseDocumentNew.id == document_id)
                    .values(ingestion_status=status)
                )
        except Exception as status_update_error:
            logger.error(f"Failed to update document status to failed: {status_update_error}")
