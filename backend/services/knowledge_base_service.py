import logging
import os
from io import BytesIO
from pathlib import Path
from tempfile import NamedTemporaryFile
from typing import List

import boto3
import numpy as np
from config import settings
from db.models.knowledge_base_document import KnowledgeBaseDocument
from docling.backend.docling_parse_v2_backend import DoclingParseV2DocumentBackend
from docling.datamodel.base_models import InputFormat
from docling.datamodel.pipeline_options import PdfPipelineOptions, TableFormerMode
from docling.document_converter import (
    DocumentConverter,
    PdfFormatOption,
    WordFormatOption,
)
from docling.pipeline.simple_pipeline import SimplePipeline
from docling.pipeline.standard_pdf_pipeline import StandardPdfPipeline
from fastapi import HTTPException, UploadFile
from litellm import acompletion, embedding
from models.knowledge_base import (
    SearchKnowledgeBaseRequest,
    SearchKnowledgeBaseResponse,
)
from sqlalchemy import delete, text
from sqlalchemy.ext.asyncio import AsyncSession

logger = logging.getLogger(__name__)


class KnowledgeBaseService:
    k = 60  # smoothing factor for hybrid search
    initial_limit = 20  # number of results to fetch from each search method

    def __init__(self):
        # assume we are only accepting "digitally-born" documents and no scanned pdfs, therefore no OCR
        do_ocr = False
        pipeline_options = PdfPipelineOptions(do_table_structure=True, do_ocr=do_ocr)
        pipeline_options.table_structure_options.mode = (
            TableFormerMode.FAST
        )  # TableFormerMode.ACCURATE

        self.doc_converter = DocumentConverter(
            allowed_formats=[
                InputFormat.PDF,
                InputFormat.DOCX,
                InputFormat.PPTX,
                InputFormat.MD,
            ],
            format_options={
                InputFormat.PDF: PdfFormatOption(
                    pipeline_cls=StandardPdfPipeline,
                    backend=DoclingParseV2DocumentBackend,
                    pipeline_options=pipeline_options,
                ),
                InputFormat.DOCX: WordFormatOption(pipeline_cls=SimplePipeline),
            },
        )

    def generate_embedding(
        self, text: str, model_name: str = "text-embedding-3-large"
    ) -> np.array:
        input_token_limit = {
            "text-embedding-3-large": 8191,
            "text-embedding-3-small": 8191,
        }
        max_chars = (
            input_token_limit[model_name] * 3
        )  # TODO: assume 3 tokens per char for now
        if len(text) > max_chars:
            logger.info(
                f"Truncating input text for embedding generation from {len(text)} to {max_chars} characters."
            )
            text = text[:max_chars]

        response = embedding(model=model_name, input=[text])
        return np.array(response["data"][0]["embedding"])

    async def process_file_content(self, file: UploadFile) -> str:
        """Convert uploaded file to markdown content."""
        file_ext = file.filename.lower().split(".")[-1]

        if file_ext == "txt":
            # For text files, read directly
            content = await file.read()
            return content.decode("utf-8")

        if file_ext not in ["pdf", "docx", "pptx", "md"]:
            raise HTTPException(
                status_code=400, detail=f"Unsupported file format: {file_ext}"
            )

        # Create a temporary file to use with docling
        with NamedTemporaryFile(suffix=f".{file_ext}", delete=False) as temp_file:
            content = await file.read()
            temp_file.write(content)
            temp_file.flush()

            try:
                # Convert document using docling
                conv_results = list(
                    self.doc_converter.convert_all([Path(temp_file.name)])
                )
                if not conv_results:
                    raise HTTPException(
                        status_code=500, detail="Failed to convert document"
                    )
                markdown_content = conv_results[0].document.export_to_markdown()
                return markdown_content
            finally:
                # Clean up temporary file
                os.unlink(temp_file.name)

    async def parse_filename(self, filename: str) -> tuple[str, str]:
        """Parse client name and project name from filename."""
        parts = [part.strip() for part in filename.split("-")]

        if len(parts) < 3:
            # If filename doesn't match expected format, use defaults
            return "Unknown Client", "Unknown Project"

        return (
            parts[1],
            parts[2].rsplit(".", 1)[0],
        )  # Remove file extension from project name

    async def generate_title(self, content: str, max_chars: int = 80) -> str:
        """Generate a title for the document using AI."""
        messages = [
            {"role": "system", "content": "You are a helpful AI Assistant."},
            {
                "role": "user",
                "content": f"""<document>{content[:3000]}</document>\n
                <instructions>Generate a concise and descriptive title for the document above.. Title should be maximum {max_chars} characters. Title should be a single sentence. Title have to be descriptive, for example, if the document is a statement of work for a project, the title should describe what the project is about. Don't include any quotes or any other information, just return the title.</instructions>""",
            },
        ]

        response = await acompletion(
            model=settings.MODEL,
            messages=messages,
            temperature=0.7,
            stream=False,
            timeout=45,
            max_retries=3,
        )

        title = response.choices[0].message.content
        return title

    async def ingest_document(
        self, session: AsyncSession, file: UploadFile, s3_key: str
    ) -> KnowledgeBaseDocument:
        """Process and ingest a document into the knowledge base."""
        content = await self.process_file_content(file)
        embedding = self.generate_embedding(content)

        client_name, project_name = await self.parse_filename(file.filename)
        title = await self.generate_title(content)

        doc = KnowledgeBaseDocument(
            file_path=s3_key,
            file_name=file.filename,
            title=title,
            client_name=client_name,
            project_name=project_name,
            content=content,
            embedding=embedding,
        )
        session.add(doc)
        await session.commit()
        await session.refresh(doc)
        return doc

    async def ingest_documents_from_s3(
        self, session: AsyncSession, s3_folder_path: str
    ) -> List[str]:
        s3_client = boto3.client(
            "s3",
            aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
            aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
            region_name=settings.AWS_REGION,
        )
        bucket = settings.s3_bucket_name
        prefix = (
            s3_folder_path if s3_folder_path.endswith("/") else f"{s3_folder_path}/"
        )

        objects_response = s3_client.list_objects_v2(Bucket=bucket, Prefix=prefix)
        if "Contents" not in objects_response:
            print(f"No documents found in bucket {bucket} under {s3_folder_path}")
            return []
        print(
            f"Ingesting {len(objects_response['Contents'])} documents from {s3_folder_path}"
        )

        doc_file_paths = []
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

                doc = await self.ingest_document(session, file, key)
                doc_file_paths.append(doc.file_path)
                print(f"Successfully ingested document from S3 key: {key}")
            except Exception as e:
                print(f"Failed to ingest document {key}: {str(e)}")
                continue

        return doc_file_paths

    async def delete_document(self, session: AsyncSession, file_path: str):
        """Delete a document from the database."""
        try:
            query = delete(KnowledgeBaseDocument).where(
                KnowledgeBaseDocument.file_path == file_path
            )
            result = await session.execute(query)
            if result.rowcount == 0:
                raise HTTPException(
                    status_code=404,
                    detail=f"DB: Document with file_path '{file_path}' not found",
                )
            await session.commit()
        except Exception as e:
            await session.rollback()
            raise e

    async def search_documents(
        self, session: AsyncSession, query: SearchKnowledgeBaseRequest
    ) -> SearchKnowledgeBaseResponse:
        query_embedding = self.generate_embedding(query.query_text)

        hybrid_query = text(
            """
            WITH semantic_search AS (
                SELECT file_path,
                    RANK() OVER (ORDER BY embedding <=> :embedding) AS rank
                FROM knowledge_base_documents
                ORDER BY embedding <=> :embedding
                LIMIT :initial_limit
            ),
            keyword_search AS (
                SELECT file_path,
                    RANK() OVER (ORDER BY ts_rank_cd(fts, query) DESC) AS rank
                FROM knowledge_base_documents, plainto_tsquery('english', :query) query
                WHERE fts @@ query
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
                d.title,
                d.client_name,
                d.project_name,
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
                "embedding": query_embedding,
                "k": self.k,
                "initial_limit": self.initial_limit,
                "limit": query.n_documents,
            },
        )

        documents = result.mappings().all()
        return SearchKnowledgeBaseResponse(documents=list(documents))
