import uuid
from pathlib import Path

from pydantic_ai import ModelRetry, RunContext
from pydantic_ai.messages import ToolReturn
from sqlalchemy import func, select

from app.agent.context import Dependencies
from app.db.models import Chunk, KnowledgeBaseDocumentNew
from app.db.session import get_db_session


async def read_tool(
    ctx: RunContext[Dependencies],
    document_id: str,
    pages: list[int] | None = None,
) -> ToolReturn:
    """
    READ specific pages (or all pages) from a document in the knowledge base.

    Use this tool when you need the exact content of a document. The content is
    returned as markdown text extracted during ingestion. Use it **only after**
    a previous `list_tool` call has returned the exact `document_id` you want.

    Example:
        User -> "Read pages 1-3 of the document with id 3ab1-4e6…"
        Assistant -> read_tool(document_id="3ab1-4e6…", pages=[1, 2, 3])

        User -> "Read the entire document with id 3ab1-4e6…"
        Assistant -> read_tool(document_id="3ab1-4e6…")

    Args:
        document_id (str): The UUID string identifier of the document to read from
            the knowledge base. This should be a valid document ID that exists in
            the system, obtained from a previous `list_tool` call.
        pages (list[int] | None): Optional list of 1-indexed page numbers to read.
            For example, [1, 3, 5] reads pages 1, 3, and 5. If None, returns all
            pages (up to a reasonable limit). Page numbers start at 1.

    Returns:
        ToolReturn: A structured response containing:
            - result: Dictionary with document metadata:
                - found (bool): Whether the document was found
                - file_path (str): The virtual path of the document
                - file_name (str): The name of the document file
                - total_pages (int): Total number of pages in the document
                - pages_returned (list[int]): 1-indexed page numbers returned
            - content: List containing a TextPart with the page contents as markdown
    """
    # Validate document_id format
    try:
        doc_uuid = uuid.UUID(document_id)
    except ValueError:
        raise ModelRetry("Document ID is not valid. Use a valid Document ID from list_tool.")

    async with get_db_session() as session:
        # Get document metadata
        doc = await session.get(KnowledgeBaseDocumentNew, doc_uuid)
        if doc is None:
            return ToolReturn({"found": False, "error": "Document not found"})

        # Get total page count
        total_pages_result = await session.execute(
            select(func.count()).where(Chunk.knowledge_base_document_id == doc_uuid)
        )
        total_pages = total_pages_result.scalar() or 0

        if total_pages == 0:
            return ToolReturn(
                {
                    "found": True,
                    "file_path": doc.virtual_path,
                    "file_name": Path(doc.virtual_path).name,
                    "total_pages": 0,
                    "pages_returned": [],
                    "error": "Document has no content (not yet ingested or empty)",
                }
            )

        # Build query for chunks
        query = (
            select(Chunk)
            .where(Chunk.knowledge_base_document_id == doc_uuid)
            .order_by(Chunk.chunk_index)
        )

        if pages:
            # Validate page numbers
            invalid_pages = [p for p in pages if p < 1 or p > total_pages]
            if invalid_pages:
                raise ModelRetry(
                    f"Invalid page numbers: {invalid_pages}. "
                    f"Document has {total_pages} pages. Use page numbers 1-{total_pages}."
                )
            # Convert 1-indexed to 0-indexed for database query
            chunk_indices = [p - 1 for p in pages]
            query = query.where(Chunk.chunk_index.in_(chunk_indices))

        result = await session.execute(query)
        chunks = result.scalars().all()

        # Build content from chunks
        content_parts = []
        pages_returned = []

        for chunk in chunks:
            page_num = chunk.chunk_index + 1  # Convert back to 1-indexed
            pages_returned.append(page_num)

            if chunk.content:
                content_parts.append(chunk.content)
            else:
                # Handle visual chunks (PDFs stored as images) that may not have text content
                content_parts.append(f"## Page {page_num}/{total_pages}\n[Visual content - no text extracted]")

        # Join all content with newlines
        full_content = "\n\n".join(content_parts)

        return ToolReturn(
            {
                "found": True,
                "file_path": doc.virtual_path,
                "file_name": Path(doc.virtual_path).name,
                "total_pages": total_pages,
                "pages_returned": pages_returned,
            },
            content=[full_content],
        )
