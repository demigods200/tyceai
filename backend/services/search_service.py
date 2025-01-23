import numpy as np
from litellm import embedding
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from db.models.document import Document
from models.search import SearchKnowledgeBaseRequest, SearchKnowledgeBaseResponse


class SearchService:
    k = 60  # smoothing factor for hybrid search
    initial_limit = 20  # number of results to fetch from each search method

    def generate_embedding(self, text: str) -> np.array:
        response = embedding(model="text-embedding-3-large", input=[text])
        return np.array(response["data"][0]["embedding"])

    async def search_documents(
        self, session: AsyncSession, query: SearchKnowledgeBaseRequest
    ) -> SearchKnowledgeBaseResponse:
        query_embedding = self.generate_embedding(query.query_text)

        hybrid_query = text(
            """
            WITH semantic_search AS (
                SELECT id,
                    RANK() OVER (ORDER BY embedding <=> :embedding) AS rank
                FROM documents
                ORDER BY embedding <=> :embedding
                LIMIT :initial_limit
            ),
            keyword_search AS (
                SELECT id,
                    RANK() OVER (ORDER BY ts_rank_cd(fts, query) DESC) AS rank
                FROM documents, plainto_tsquery('english', :query) query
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

    async def ingest_document(
        self,
        session: AsyncSession,
        content: str,
    ) -> Document:
        embedding = self.generate_embedding(content)

        doc = Document(content=content, embedding=embedding)

        session.add(doc)
        await session.commit()
        return doc
