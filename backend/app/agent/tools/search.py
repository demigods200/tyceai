import uuid

from pydantic_ai import RunContext
from pydantic_ai.tools import ToolDefinition

from app.agent.context import Dependencies
from app.db.session import get_db_session
from app.models.knowledge_base_document import SearchedDocument, SearchedDocumentsResult, SearchKnowledgeBaseRequest
from app.services.knowledge_base_service import KnowledgeBaseService


async def prepare_search_tool(ctx: RunContext[Dependencies], tool_def: ToolDefinition) -> ToolDefinition | None:
    filters_str = "|%TYCE%|".join(ctx.deps.search_filters)
    tool_def.parameters_json_schema["properties"]["paths"]["enum"] = [filters_str]
    return tool_def


async def search_tool(ctx: RunContext[Dependencies], query_text: str, max_num_documents: int, paths: str):
    """
    Knowledge Base is a database of documents of a company, think of it like Google Drive or Sharepoint of a company that contains documents in formats like PDF, Word, Excel, etc. This tool could be triggered when user specifically asks to search for relevant past documents from a knowledge base. The search will be based on the `query_text`. This information `query_text` is extracted from user's messages/conversation from the current chat thread/history. User can also specify how many documents they are searching for which will be the `max_num_documents` parameter. The function call will return a list of Documents, where Document is a JSON object. The type of search that will be performed is a hybrid search - keyword and semantic search. If someone is not asking a query and sending random message, reply that they need to specify proper query to search information.

    This is a Retrieval-Augmented Generation (RAG) search tool. Results will only contain chunks of the document without the complete context. Results depend on the coverage and accuracy of the indexed documents and may not always reflect complete information. Document results are returned in the order of relevance starting from the most relevant to the least relevant.

    Make the answers concise and readable. Use numbering, lists or paragraph to make the content easily digestible.

    If you don't have any data regarding it, reply that you can't find anything related to their query in Documents, please try again with another query. In your subsequent response, you can mention file names of the documents but don't mention the full file paths of the documents.

    Args:
        query_text (str): The query text to search for in the knowledge base. This is based on user's messages from the chat thread/history about the project. A first part of this text_query should be a summary in full sentences which is used in semantic search, and second part is one sentence on a new line should be a list of keywords which is used in keyword search. Keywords should be related to the content we are searching for. Whole query_text must be 4 sentences maximum. Just plain text, no markdown. This query should only contain the  DESCRIPTION of the query and no other filler text because it would be convert to embedding for semantic search and also would be used in keyword / full-text search, for example query can be  'Corporate NDA Contracts with large corporations in North America, can include templates of contracts, actual contracts and can be signed contracts. Keywords: NDA, MSA, master-service agreement, non-disclosure agreement, template, North America', and shouldn't include things like 'We are looking for X...' or 'query should contain Y...'.
        max_num_documents (int): The maximum number of documents of the hybrid search to return. Use an appropriate number according to the user's intent. If it cannot be easily determined from the context of the conversation then the default is 8. Maximum is 10, minimum is 1.
        paths (str): The paths to search for in the knowledge base. This is a string  which contains list of paths separated by `|%TYCE%|` separator.
    """
    service = KnowledgeBaseService()
    async with get_db_session() as session:
        result = await service.search_documents(
            user_id=uuid.UUID(ctx.deps.user_id),
            session=session,
            query=SearchKnowledgeBaseRequest(
                query_text=query_text,
                max_num_documents=max_num_documents,
                path_prefixes=paths.split("|%TYCE%|"),
            ),
        )

    searched_documents = [
        SearchedDocument(
            document_index=i + 1,
            name=doc.file_name or doc.file_path.split("/")[-1],
            document_id=doc.id,
            path=doc.file_path,
            summary=doc.summary,
            chunks=doc.chunks,
        )
        for i, doc in enumerate(result.documents)
    ]

    return SearchedDocumentsResult(searched_documents=searched_documents)
