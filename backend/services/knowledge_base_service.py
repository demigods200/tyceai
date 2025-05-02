import logging
from datetime import datetime
from io import BytesIO, StringIO
from typing import Any

import boto3
import cohere
import numpy as np
from botocore.exceptions import ClientError
from fastapi import HTTPException, UploadFile
from litellm import acompletion, embedding
from numpy._typing import NDArray
from pdfminer.high_level import extract_text_to_fp
from sqlalchemy import asc, delete, desc, select, text, update
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from config import settings
from db.models import KnowledgeBaseDocument
from models.knowledge_base_document import (
    DocumentListItemResponse,
    ListDocumentsResponse,
    ListDocumentsSortBy,
    OrderDirection,
    SearchKnowledgeBaseRequest,
    SearchKnowledgeBaseResponse,
)
from services.file_extraction_service import FileExtraction
from utils.constants import EMBEDDING_DIMENSION
from utils.documents import image_bytes_to_base64_uri

logger = logging.getLogger(__name__)


class KnowledgeBaseService:
    def __init__(self, file_extraction: FileExtraction = FileExtraction(), k: int = 60, initial_limit: int = 20):
        self.file_extraction = file_extraction
        self.k = k  # smoothing factor for hybrid search
        self.initial_limit = initial_limit  # number of results to fetch from each search method
        self.co_client = cohere.ClientV2(api_key=settings.COHERE_API_KEY)

    def generate_embedding(self, text: str, model_name: str = "text-embedding-3-large") -> NDArray[Any]:
        input_token_limit = {
            "text-embedding-3-large": 8191,
            "text-embedding-3-small": 8191,
        }
        max_chars = input_token_limit[model_name] * 3  # TODO: assume 3 tokens per char for now
        if len(text) > max_chars:
            logger.info(f"Truncating input text for embedding generation from {len(text)} to {max_chars} characters.")
            text = text[:max_chars]

        response = embedding(model=model_name, input=[text])
        return np.array(response["data"][0]["embedding"])

    def embed_texts(self, texts: list[str], model_name: str = "embed-v4.0") -> list[list[float]] | None:
        try:
            response = self.co_client.embed(
                model=model_name,
                texts=texts,
                input_type="search_document",
                embedding_types=["float"],
                output_dimension=EMBEDDING_DIMENSION,
            )
            return response.embeddings.float
        except Exception as e:
            logger.error(f"Error embedding texts: {e}", exc_info=True)
            return None

    def embed_images(self, image_uris: list[str], model_name: str = "embed-v4.0") -> list[list[float]] | None:
        try:
            response = self.co_client.embed(
                model=model_name,
                images=image_uris,
                input_type="image",
                embedding_types=["float"],
                output_dimension=EMBEDDING_DIMENSION,
            )
            return response.embeddings.float
        except Exception as e:
            logger.error(f"Error embedding images: {e}", exc_info=True)
            return None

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

    async def ingest_document(self, session: AsyncSession, file: UploadFile, s3_key: str) -> None:
        """Process and ingest a document into the knowledge base."""
        extracted_contents, file_ext = await self.file_extraction.extract_file_content(file)
        # TODO: extrapolate to all contents with chunking
        first_chunk = 0
        contents = [extracted_contents[first_chunk]]  # right now just pick the first image (full markdown tho)
        if file_ext == ".jpg" or file_ext == ".jpeg" or file_ext == ".png":
            base64_urls = [image_bytes_to_base64_uri(image_bytes) for image_bytes in contents]
            embeddings = self.embed_images(base64_urls)

            pdf_bytes = await file.read()
            output_string = StringIO()
            extract_text_to_fp(BytesIO(pdf_bytes), output_string)
            contents = [output_string.getvalue().strip()]
        elif file_ext == ".md":
            embeddings = self.embed_texts(contents)
        else:
            raise HTTPException(
                status_code=400, detail=f"Unsupported file type for embedding. Got file extension: {file_ext}"
            )

        title = await self.generate_title(contents[first_chunk])

        stmt = insert(KnowledgeBaseDocument).values(
            file_path=s3_key,
            file_name=file.filename,
            title=title,
            content=contents[first_chunk],  # this column will be used to keyword search extraction
            embedding=embeddings[first_chunk],
        )
        stmt = stmt.on_conflict_do_update(
            index_elements=[KnowledgeBaseDocument.file_path],
            # added updated_at manually here because onupdate values doesn't work with ON CONFLICT DO UPDATE
            set_=dict(
                title=stmt.excluded.title,
                content=stmt.excluded.content,
                embedding=stmt.excluded.embedding,
                updated_at=datetime.now(),
            ),
        )
        await session.execute(stmt)
        await session.commit()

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

                await self.ingest_document(session, file, key)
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
        query_embedding = self.generate_embedding(query.query_text)

        hybrid_query = text(
            """
            WITH semantic_search AS (
                SELECT file_path,
                    RANK() OVER (ORDER BY embedding <=> :embedding) AS rank
                FROM knowledge_base_documents
                WHERE file_path LIKE :user_id
                ORDER BY embedding <=> :embedding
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
                d.title,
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
        sort_by: ListDocumentsSortBy = ListDocumentsSortBy.UPDATED_AT,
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
