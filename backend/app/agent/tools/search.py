import uuid

from pydantic_ai import RunContext

from app.agent.context import Dependencies
from app.models.knowledge_base_document import SearchedDocument, SearchedDocumentsResult
from app.services.knowledge_base_service import KnowledgeBaseService
from app.utils.constants import ATTACHED_FOLDERS, FOLDER_PATH
from app.utils.logger import logger

search_tool_prompt = f"""
    Knowledge Base is a database of documents of a company, think of it like Google Drive or Sharepoint of a company that contains documents in formats like PDF, Word, Excel, etc.

    When to call this tool:
    - MUST ALWAYS call when user has {ATTACHED_FOLDERS} in the most recent user message, search those folders to answer their questions
    - Call when user explicitly asks to "search" or "find" documents
    - Call when you need additional information from documents and {ATTACHED_FOLDERS} were mentioned in conversation

    When NOT to call:
    - User's question can be answered from chat history or your existing knowledge
    - No folders attached and user hasn't asked to search the knowledge base

    The search will be based on multiple `queries`. This information `queries` is extracted from user's messages/conversation from the current chat thread/history. User can also specify how many chunks they are searching for which will be the `max_chunks` parameter. The function call will return a list of chunks/parts of Documents, where Document is a JSON object. The type of search that will be performed is a hybrid search - keyword and semantic search. If someone is not asking a query and sending random message, reply with clarifications on what they are looking to search for.

    Use multiple queries when searching for a single subject that can be described in different ways, or when you want to cast a wider net to find relevant documents.

    This is a Retrieval-Augmented Generation (RAG) search tool. Results will only contain chunks of the document without the complete context. Results depend on the coverage and accuracy of the indexed documents and may not always reflect complete information. Document results are returned in the order of relevance starting from the most relevant to the least relevant.

    Make the answers concise and readable. Use numbering, lists or paragraph to make the content easily digestible.

    If you didn't find any documents related to their query, reply that you can't find anything related to their query in Documents, and suggest the user to refine their query.

    In your subsequent response, you can mention file names or folder names of the documents but don't mention the full file paths of the documents.

    Args:
        queries (list[str]): A list of query texts to search for in the knowledge base. These are based on user's messages from the chat thread/history about the project. The first part of each query should be a summary in full sentences which is used in semantic search, and second part is one sentence on a new line should be a list of keywords which is used in keyword search. Keywords should be related to the content we are searching for. The query text must be 4 sentences maximum. Just plain text, no markdown. The number of queries should be minimum 2 and maximum 4, and should cover the search topic from different angles. This query should only contain the DESCRIPTION of the query and no other filler text because it would be convert to embedding for semantic search and also would be used in keyword / full-text search, for example query can be 'Corporate NDA Contracts with large corporations in North America, can include templates of contracts, actual contracts and can be signed contracts. Keywords: NDA, MSA, master-service agreement, non-disclosure agreement, template, North America', and shouldn't include things like 'We are looking for X...' or 'query should contain Y...'.
        max_chunks (int): The maximum total number of chunks to return across all documents. Default to 40 for most queries. Use 40-60 for broad or complex queries requiring comprehensive results. Use 20-40 for simple or narrow queries.
        folder_search_paths (list[str]): List of folder paths to search. When {ATTACHED_FOLDERS} appear in the LATEST user message, you MUST include ALL `{FOLDER_PATH}` values - the user just attached them for a reason. For subsequent searches in the same conversation, you may be selective based on context. Also, you may pass an empty list [] to search across all documents when no folders are attached.
"""


async def search_tool(
    ctx: RunContext[Dependencies], queries: list[str], max_chunks: int, folder_search_paths: list[str]
):
    logger.info(
        f"Searching for documents with queries: {queries}, max_chunks: {max_chunks}, folder_search_paths: {folder_search_paths}"
    )
    service = KnowledgeBaseService()
    result = await service.search_documents(
        user_id=uuid.UUID(ctx.deps.user_id),
        queries=queries,
        max_chunks=max_chunks,
        path_prefixes=folder_search_paths,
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
    logger.info(f"Searched documents: {searched_documents}")

    return SearchedDocumentsResult(searched_documents=searched_documents)


search_tool.__doc__ = search_tool_prompt  # docstring couldn't accept f-strings, so assign manually...
