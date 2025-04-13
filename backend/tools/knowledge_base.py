from sqlalchemy.ext.asyncio import AsyncSession

from models.knowledge_base_document import KnowledgeBaseDocumentResponse, SearchKnowledgeBaseRequest
from services.knowledge_base_service import KnowledgeBaseService


def format_document(document: KnowledgeBaseDocumentResponse):
    return f"File Path: {" / ".join(document.file_path.split(" / ")[1:])}\n" + document.content


async def knowledge_base_tool(query: str, n_documents: int, user_id: str, session: AsyncSession):
    """
    Search knowledge base for facts, knowledge summary or references
    You are a document researcher. Find relevant information from user provided documents using query provided by user. Do not mention about documents in the response only add references for documents. Make the response user friendly and easily understandable.
    In the next message
    If someone is not asking a query and sending random message, reply that they need to specify proper query to search information
    If you don't have any data regarding it, reply that you can't find anything related to their query in projects, please try again with another query.
    Mention the file_path in reference for each information.
    Strictly use GitHub footnote format to link the references: [^1], [^2]
    Increment number for each reference and If the answer has references then add GitHub footnote at the end:
    [^1]: file_path
    [^2]: file_path
    Example:
    Statement from document [^1]
    [^1]: document or file path

    :param str query: query to search for in knowledge base
    :param int n_documents: number of documents to search for
    :param str user_id: current user id
    :param AsyncSession session: current database session
    """
    service = KnowledgeBaseService()
    result = await service.search_documents(
        user_id=user_id, session=session, query=SearchKnowledgeBaseRequest(query_text=query, n_documents=n_documents)
    )
    for doc in result.documents:
        doc.file_path = "/".join(doc.file_path.split("/")[1:])

    return result
