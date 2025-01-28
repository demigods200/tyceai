from typing import List

import boto3
import numpy as np
from litellm import embedding
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from config import settings
from db.models.knowledge_base_document import KnowledgeBaseDocument
from models.knowledge_base import SearchKnowledgeBaseRequest, SearchKnowledgeBaseResponse


class KnowledgeBaseService:
    k = 60  # smoothing factor for hybrid search
    initial_limit = 20  # number of results to fetch from each search method

    def generate_embedding(self, text: str) -> np.array:
        response = embedding(model="text-embedding-3-large", input=[text])
        return np.array(response["data"][0]["embedding"])

    async def ingest_document(
        self,
        session: AsyncSession,
        content: str,
    ) -> KnowledgeBaseDocument:
        embedding = self.generate_embedding(content)

        doc = KnowledgeBaseDocument(content=content, embedding=embedding)

        session.add(doc)
        await session.commit()
        await session.refresh(doc)
        return doc

    async def ingest_documents_from_s3(self, session: AsyncSession, s3_folder_path: str) -> List[int]:
        s3_client = boto3.client(
            "s3",
            aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
            aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
            region_name=settings.AWS_REGION,
        )
        bucket = settings.s3_bucket_name
        prefix = s3_folder_path if s3_folder_path.endswith("/") else f"{s3_folder_path}/"

        objects_response = s3_client.list_objects_v2(Bucket=bucket, Prefix=prefix)
        print(f"Objects response: {objects_response}")
        if "Contents" not in objects_response:
            print(f"No documents found in bucket {bucket} under {s3_folder_path}")
            return []
        print(f"Ingesting {len(objects_response['Contents'])} documents from {s3_folder_path}")

        doc_ids = []
        for obj in objects_response["Contents"]:
            key = obj["Key"]
            if key.endswith("/"):  # skip folders
                continue

            placeholder_content = f"Placeholder markdown for object in S3 key: {key}"
            doc = await self.ingest_document(session, placeholder_content)
            doc_ids.append(doc.id)

        return doc_ids

    async def search_documents(
        self, session: AsyncSession, query: SearchKnowledgeBaseRequest
    ) -> SearchKnowledgeBaseResponse:
        query_embedding = self.generate_embedding(query.query_text)

        hybrid_query = text(
            """
            WITH semantic_search AS (
                SELECT id,
                    RANK() OVER (ORDER BY embedding <=> :embedding) AS rank
                FROM knowledge_base_documents
                ORDER BY embedding <=> :embedding
                LIMIT :initial_limit
            ),
            keyword_search AS (
                SELECT id,
                    RANK() OVER (ORDER BY ts_rank_cd(fts, query) DESC) AS rank
                FROM knowledge_base_documents, plainto_tsquery('english', :query) query
                WHERE fts @@ query
                ORDER BY ts_rank_cd(fts, query) DESC
                LIMIT :initial_limit
            )
            SELECT
                COALESCE(semantic_search.id, keyword_search.id) AS id,
                COALESCE(1.0 / (:k + semantic_search.rank), 0.0) +
                COALESCE(1.0 / (:k + keyword_search.rank), 0.0) AS score
            FROM semantic_search
            FULL OUTER JOIN keyword_search ON semantic_search.id = keyword_search.id
            ORDER BY score DESC
            LIMIT :limit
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
