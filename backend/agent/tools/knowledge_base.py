from typing import Annotated

from langchain_core.tools import tool
from langgraph.prebuilt import InjectedState

from agent.state import AgentState
from models.knowledge_base_document import KnowledgeBaseDocumentResponse, SearchKnowledgeBaseRequest
from services.knowledge_base_service import KnowledgeBaseService


def format_document(document: KnowledgeBaseDocumentResponse):
    return f"File Path: {" / ".join(document.file_path.split(" / ")[1:])}\n" + document.content


@tool
async def knowledge_base_tool(query_text: str, max_num_documents: int, state: Annotated[AgentState, InjectedState]):
    """
    Knowledge Base is a database of documents of a company's past projects. This tool could be triggered when user specifically asks to search for relevant past documents from a knowledge base. The search is based on the `query_text` which is information about this new project that user is trying to generate a contract for. This information `query_text` is extracted from user's messages from the current chat thread/history about the project. User can also specify how many documents they are searching for which will be the `max_num_documents` parameter. The function call will return a list of Documents, where Document is a JSON object. The type of search that will be performed is a hybrid search - keyword and semantic search. If someone is not asking a query and sending random message, reply that they need to specify proper query to search information.
    Make the answers concise and readable. Use numbering, lists or paragraph to make the content easily digestible.
    If you don't have any data regarding it, reply that you can't find anything related to their query in projects, please try again with another query. In your subsequent response, you can mention file names of the documents but don't mention the full file paths of the documents.

    :param str query_text: The query text to search for in the knowledge base. This is based on user's messages from the chat thread/history about the project. A part of this text_query should be a summary in full sentences which is used in semantic search, and one sentence on a new line should be a list of keywords which is used in keyword search. Could be 4 sentences maximum. Just plain text, no markdown.
    :param int max_num_documents: The maximum number of documents of the hybrid search to return. If cannot be easily determined from the context of the conversation then the default is 8. Maximum is 10, minimum is 1.
    :param str user_id: current user id
    :param AsyncSession session: current database session
    """
    service = KnowledgeBaseService()
    result = await service.search_documents(
        user_id=state.get("user_id"),
        session=state.get("session"),
        query=SearchKnowledgeBaseRequest(query_text=query_text, max_num_documents=max_num_documents),
    )
    for doc in result.documents:
        doc.file_path = "/".join(doc.file_path.split("/")[1:])

    return result
