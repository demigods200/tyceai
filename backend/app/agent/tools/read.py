import uuid
from pathlib import Path

from pydantic_ai import ModelRetry, RunContext
from pydantic_ai.messages import ToolReturn
from pydantic_ai.tools import ToolDefinition
from sqlalchemy import func, select

from app.agent.context import Dependencies
from app.db.models import Chunk, KnowledgeBaseDocumentNew
from app.db.session import AsyncSessionLocal
from app.utils.constants import MAX_PAGES_PER_READ


async def prepare_read_tool(ctx: RunContext[Dependencies], tool_def: ToolDefinition) -> ToolDefinition:
    """Inject MAX_PAGES_PER_READ into the tool description and set pages constraints."""
    if tool_def.description:
        tool_def.description = tool_def.description.format(MAX_PAGES_PER_READ=MAX_PAGES_PER_READ)
    tool_def.parameters_json_schema["properties"]["pages"]["minItems"] = 1
    return tool_def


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
        pages (list[int]): List of 1-indexed page numbers to read (max {MAX_PAGES_PER_READ} per call).
            Check the table_of_contents to find which pages contain the section you need.

    Returns:
        ToolReturn: Document content as markdown text with metadata about pages returned.

    Examples:
        **Multiple calls when first read doesn't have the answer:**
        ToC: `1. MEP [76-80]`, `2. Electrical [81-90]`, `3. Site Plan [91-95]`
        Query: "What are the exterior lighting specs?"
        - read_tool(document_id="00000000-0000-0000-0000-000000000000", pages=[76, 77, 78, 79, 80])  // Try MEP first
        - Result doesn't mention exterior lighting
        - read_tool(document_id="00000000-0000-0000-0000-000000000000", pages=[81, 82, 83, 84, 85, 86, 87, 88, 89, 90])  // Try Electrical
        - read_tool(document_id="00000000-0000-0000-0000-000000000000", pages=[91, 92, 93, 94, 95])  // Try Site Plan
        - Now you can answer or confirm it's not in the document

        ToC: `3. Terms and Conditions [12-18]`
        Query: "What are the payment terms?"
        - read_tool(document_id="abc-123", pages=[12, 13, 14, 15, 16, 17, 18])  // Read entire section

        ToC: `1. Executive Summary [1-3]`, `2. Technical Approach [8-12]`, `3. Pricing [13-18]`
        Query: "Summarize this proposal"
        - read_tool(document_id="abc-123", pages=[1, 2, 3, 13, 14, 15, 16, 17, 18])  // Key sections
    """
    try:
        doc_uuid = uuid.UUID(document_id)
    except ValueError:
        raise ModelRetry(
            f"Invalid document_id '{document_id}'. "
            "Use the complete UUID from the <document_id> tag in the attachment, "
        )

    if len(pages) > MAX_PAGES_PER_READ:
        raise ModelRetry(
            f"Too many pages requested ({len(pages)}). Maximum is {MAX_PAGES_PER_READ} per call. "
            "Split into multiple read_tool calls."
        )

    async with AsyncSessionLocal() as session:
        # TODO: Verify Ownership
        doc = await session.get(KnowledgeBaseDocumentNew, doc_uuid)
        if doc is None:
            return ToolReturn({"found": False, "error": "Document not found"})

        total_pages_result = await session.execute(
            select(func.count()).where(Chunk.knowledge_base_document_id == doc_uuid)
        )
        total_pages = total_pages_result.scalar() or 0

        query = select(Chunk).where(Chunk.knowledge_base_document_id == doc_uuid).order_by(Chunk.chunk_index)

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

        content_parts = []
        pages_returned = []

        for chunk in chunks:
            page_num = chunk.chunk_index + 1  # Convert back to 1-indexed
            pages_returned.append(page_num)

            if chunk.content:
                content_parts.append(chunk.content)

        full_content = "\n\n".join(content_parts)

        # Return everything in the dict - do NOT use content=[] as it becomes a UserPromptPart
        return ToolReturn(
            {
                "found": True,
                "file_path": doc.virtual_path,
                "file_name": Path(doc.virtual_path).name,
                "total_pages": total_pages,
                "pages_returned": pages_returned,
                "content": full_content,
                "next_action": "If this doesn't answer the query, immediately call read_tool again with different pages. Do NOT ask permission.",
            }
        )
