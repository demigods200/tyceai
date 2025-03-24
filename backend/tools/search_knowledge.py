
from sqlalchemy.ext.asyncio import AsyncSession
from models.knowledge_base_document import SearchKnowledgeBaseRequest, SearchKnowledgeBaseResponse
from services.knowledge_base_service import KnowledgeBaseService


async def search_knowledge_base(query: str, n_documents: int, user_id: str, session: AsyncSession) -> SearchKnowledgeBaseResponse:
    """
    Search knowledge base for facts, knowledge summary or references

    :param str query: query to search for in knowledge base
    :param int n_documents: number of documents to search for
    :param str user_id: current user id
    :param AsyncSession session: current database session
    """
    service = KnowledgeBaseService()
    result = await service.search_documents(
        user_id=user_id,
        session=session,
        query=SearchKnowledgeBaseRequest(query_text=query, n_documents=n_documents)
    )
    return result
