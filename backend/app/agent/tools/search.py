import uuid
from collections.abc import Sequence
from textwrap import dedent

from pydantic_ai import RunContext, format_as_xml
from pydantic_ai.messages import ToolReturn, UserContent
from pydantic_ai.tools import ToolDefinition

from app.agent.context import Dependencies
from app.db.session import get_db_session
from app.models.knowledge_base_document import SearchKnowledgeBaseRequest, SearchKnowledgeBaseResponse
from app.services.knowledge_base_service import KnowledgeBaseService


async def build_user_message_from_kb_docs(kb_docs: SearchKnowledgeBaseResponse) -> Sequence[UserContent]:
    """Build a user message from a list of knowledge base documents, including images of PDFs."""
    user_contents: Sequence[UserContent] = []

    document_contents = []
    for i, doc in enumerate(kb_docs.documents):
        file_path = doc.file_path
        file_name = doc.file_name or file_path.split("/")[-1]
        document_data = {
            "document_index": i + 1,
            "name": file_name,
            "document_id": doc.id,
            "summary": doc.summary,
            "chunks": doc.chunks,
        }
        document_contents.append(document_data)

    formatted_docs = format_as_xml(document_contents, root_tag="searched_documents", item_tag="document")
    user_contents.append(formatted_docs)

    prompt = dedent(
        """
        Use these documents from <searched_documents>...</searched_documents> to answer the user's query/question. Note that the retrieved documents might be incomplete as they are searched using hybrid search RAG system that can retrieve only parts of the document (chunks). Note that chunk_index is the index of the chunk inside the document. You should also use previous messages of the conversation to get more context about the user's query/question. Note that pdf documents are passed as images and extracted text.

        Use all the markdown formatting capabilities to make the response joy to read and easy to understand. If the response is too big try to make it readable by using lists, bullet points or tables whenever possible.

        If the search results are empty or unhelpful, answer the query as well as you can with existing knowledge.

        When generating a response, you must add in-line 'Tyce Citations' (aka references) to the original documents. Tyce Citation is an inline citation that references a document. You should add citations directly after each sentence where the source information was used in. When generating citations, only use the <searched_documents>...</searched_documents> to cite and DO NOT use any attachments or previous messages of the conversation to cite.

        Use a link format ` [n](tyce://doc/<document_id>)` to cite the original document, note that 'tyce://doc' is a custom and static protocol for the frontend to handle the citation and `n` is the index of the source document `document_index` from <searched_documents>...</searched_documents> starting from 1. Never output just `[n]`, it has to be the incrementing index/number like `[1]` or `[9]` that is non-repeating, and corresponds to the `document_index` of the source document. The inline citation should appear at the end of the sentence, for example if the given fact or statement or excerpt was generated you would add the inline citation at the end of that sentence.

        <short_example_of_citations>
        The agreement incorporates the SOW and attached terms and conditions, including warranty disclaimers and liability limitations [1](tyce://doc/005a276f-e9ae-4c4b-8e24-ed393e4bc05c) [2](tyce://doc/00db80b6-bb4d-4e08-adfa-408e289a823a) [3](tyce://doc/03c21323-e556-47e8-8ab5-443cd6c10e4b).

        SOW Services: This section describes the implementation services, including an executive summary of the vendor, the value of the project, and an overview of the scope. It also details the implementation fee and payment terms [4](tyce://doc/05cd9aee-8697-4af8-815e-27195412c0a1).
        </short_example_of_citations>

        DO NOT use any HTML in your response!
        """
    ).strip()

    # DO NOT mention document_id or tag_ids anywhere else in the response except the citations.

    # When documents' html tags contain `id` attribute (in case it's a .tc document), you should add these `id`s (we call them tag_ids) of the html tags to the inline citation. Format the inline citation as ` [n](tyce://doc/<document_id>?node_ids=<tag_ids>)`. tag_ids is a list of strings separated by commas, each tag_id is a 8-character string within html tag like <h2 id=\"...\"> ... </h2>. Only include tag_ids that are relevant to the given citation! If there are no relevant tag_ids, just leave the inline citation as ` [n](tyce://doc/<document_id>)`. DO NOT include chunk_index anywhere in the inline citation!

    # You can only use tag_ids from the following tags: h, p, ul, ol, table, tr, blockquote. You CANNOT use tag_ids from the following tags: li, span, td, th."
    #         """

    user_contents.append(prompt)

    return user_contents


async def prepare_search_tool(ctx: RunContext[Dependencies], tool_def: ToolDefinition) -> ToolDefinition | None:
    filters_str = "|%TYCE%|".join(ctx.deps.search_filters)
    tool_def.parameters_json_schema["properties"]["paths"]["enum"] = [filters_str]
    return tool_def


async def search_tool(ctx: RunContext[Dependencies], query_text: str, max_num_documents: int, paths: str):
    """
    Knowledge Base is a database of documents of a company, think of it like Google Drive or Sharepoint of a company that contains documents in formats like PDF, Word, Excel, etc. This tool could be triggered when user specifically asks to search for relevant past documents from a knowledge base. The search will be based on the `query_text`. This information `query_text` is extracted from user's messages/conversation from the current chat thread/history. User can also specify how many documents they are searching for which will be the `max_num_documents` parameter. The function call will return a list of Documents, where Document is a JSON object. The type of search that will be performed is a hybrid search - keyword and semantic search. If someone is not asking a query and sending random message, reply that they need to specify proper query to search information.

    This is a Retrieval-Augmented Generation (RAG) search tool. Results will only contain chunks of the document without the complete context. Results depend on the coverage and accuracy of the indexed documents and may not always reflect complete information.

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

    user_contents = await build_user_message_from_kb_docs(result)

    # Don't save the content of the documents in the database so reduce context stuffing as documents could be long
    for doc in result.documents:
        doc.chunks = []
    return ToolReturn(result, content=user_contents)
