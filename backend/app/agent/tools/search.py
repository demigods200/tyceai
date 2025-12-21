import uuid

from pydantic_ai import RunContext
from pydantic_ai.tools import ToolDefinition

from app.agent.context import Dependencies
from app.models.knowledge_base_document import SearchedDocument, SearchedDocumentsResult
from app.services.knowledge_base_service import KnowledgeBaseService


async def prepare_search_tool(ctx: RunContext[Dependencies], tool_def: ToolDefinition) -> ToolDefinition | None:
    filters_str = "|%TYCE%|".join(ctx.deps.search_filters)
    tool_def.parameters_json_schema["properties"]["paths"]["enum"] = [filters_str]
    return tool_def


async def search_tool(ctx: RunContext[Dependencies], queries: list[str], max_chunks: int, paths: str):
    """
    Knowledge Base is a database of documents of a company, think of it like Google Drive or Sharepoint of a company that contains documents in formats like PDF, Word, Excel, etc. This tool searches for relevant documents using multiple related queries concurrently, then merges and deduplicates the results.

    Use multiple queries when searching for a single subject that can be described in different ways, or when you want to cast a wider net to find relevant documents. All queries should be related to the same subject/topic.

    This is a Retrieval-Augmented Generation (RAG) search tool. Results will only contain chunks of the document without the complete context. Results depend on the coverage and accuracy of the indexed documents and may not always reflect complete information. Document results are returned in the order of relevance starting from the most relevant to the least relevant.

    Make the answers concise and readable. Use numbering, lists or paragraph to make the content easily digestible.

    If you don't have any data regarding it, reply that you can't find anything related to their query in Documents, please try again with another query. In your subsequent response, you can mention file names of the documents but don't mention the full file paths of the documents.

    Args:
        queries (list[str]): A list of related search queries for the same subject. Each query should be a summary in full sentences used for semantic search, optionally followed by keywords on a new line for keyword search. Each query must be 4 sentences maximum. Just plain text, no markdown. Queries should only contain the DESCRIPTION of what to search for, not filler text. Example queries: ['Corporate NDA Contracts with large corporations in North America. Keywords: NDA, non-disclosure agreement, template', 'Confidentiality agreements and trade secret protection documents. Keywords: confidentiality, trade secret, proprietary information'].
        max_chunks (int): The maximum total number of chunks to return across all documents. Default to 50 for most queries. Use 70-100 for broad or complex queries requiring comprehensive results. Use 20-40 for simple or narrow queries.
        paths (str): The paths to search for in the knowledge base. This is a string which contains list of paths separated by `|%TYCE%|` separator.
    """
    service = KnowledgeBaseService()
    result = await service.search_documents_multi_query(
        user_id=uuid.UUID(ctx.deps.user_id),
        queries=queries,
        max_chunks=max_chunks,
        path_prefixes=paths.split("|%TYCE%|"),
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
