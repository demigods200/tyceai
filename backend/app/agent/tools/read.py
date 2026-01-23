import uuid
from pathlib import Path

from pydantic_ai import ModelRetry, RunContext
from pydantic_ai.messages import ToolReturn
from sqlalchemy import func, select

from app.agent.context import Dependencies
from app.db.models import Chunk, KnowledgeBaseDocumentNew
from app.db.session import AsyncSessionLocal


async def read_tool(
    ctx: RunContext[Dependencies],
    document_id: str,
    pages: list[int],
) -> ToolReturn:
    """
    Read specific pages from an attached document.

    Use this tool to read pages from a long document when you need more context
    than what's shown in the summary. The document_id comes from the <document_id>
    tag in the attachment.

    Args:
        document_id (str): The full UUID of the document from the <document_id> tag
            in the attachment. Must be a complete UUID like "53aeee92-eb12-4567-89ab-cdef01234567".
        pages (list[int]): List of 1-indexed page numbers to read, e.g. [1, 2, 3].
            Check the table_of_contents to find which pages contain the section you need.

    Returns:
        ToolReturn: Document content as markdown text with metadata about pages returned.
    """
    # Validate document_id format
    try:
        doc_uuid = uuid.UUID(document_id)
    except ValueError:
        raise ModelRetry(
            f"Invalid document_id '{document_id}'. "
            "Use the complete UUID from the <document_id> tag in the attachment, "
            "e.g. '53aeee92-eb12-4567-89ab-cdef01234567'."
        )

    async with AsyncSessionLocal() as session:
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
        query = select(Chunk).where(Chunk.knowledge_base_document_id == doc_uuid).order_by(Chunk.chunk_index)

        if not pages:
            raise ModelRetry(
                f"You must specify which pages to read. "
                f"Document has {total_pages} pages. Check the table_of_contents to find relevant pages."
            )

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

        # Add header to clarify this is agent-retrieved content
        header = f"[Retrieved pages {', '.join(map(str, pages_returned))} from '{Path(doc.virtual_path).name}']"
        formatted_content = f"{header}\n\n{full_content}"

        return ToolReturn(
            {
                "found": True,
                "file_path": doc.virtual_path,
                "file_name": Path(doc.virtual_path).name,
                "total_pages": total_pages,
                "pages_returned": pages_returned,
            },
            content=[formatted_content],
        )
