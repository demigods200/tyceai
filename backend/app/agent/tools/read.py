import uuid
from io import BytesIO
from pathlib import Path

from fastapi import HTTPException, UploadFile
from pydantic_ai import AgentRunError, BinaryContent, RunContext
from pydantic_ai.messages import ToolReturn

from app.agent.context import Dependencies
from app.services.knowledge_base_service import KnowledgeBaseService
from app.utils.constants import AVG_CHARS_PER_PAGE, MAX_PDF_ATTACHMENT_PAGES
from app.utils.documents import extract_images_from_pdf_bytes


async def read_tool(ctx: RunContext[Dependencies], document_id: str):
    """
    READ **one** document's contents **when you ALREADY know its `document_id`.**

    Use this tool when you want the exact details of a particular document.
    Useful when you want to see the exact styling and exact content of a document.
    Use it **only after** a previous `list` call (or other step) has returned
    the exact `document_id` you want.

    Never guess IDs and never call `read_document` just to “look around”.
    For exploratory questions, pick `list` or `search` instead.


    Args:
        document_id (str): The UUID string identifier of the document to read from the
            knowledge base. This should be a valid document ID that exists in the system.

    Returns:
        ToolReturn: A structured response containing:
            - result: Dictionary with document metadata (found, file_path, file_name)
            - content: List containing a TextPart with the document content as string

    Notes:
        - Binary assets (PDFs, images) are base-64 encoded to avoid corruption.
        - Large files may be chunked by the caller; this tool always returns the
        *entire* file.

    Example:
        User -> “Open the file with id 3ab1-4e6…”
        Assistant -> read_document(document_id="3ab1-4e6…")
    """

    user_id = ctx.deps.user_id
    session = ctx.deps.db

    kb_service = KnowledgeBaseService()
    try:
        document_path, document_bytes = await kb_service.get_document_content(
            user_id=uuid.UUID(user_id), session=session, document_id=document_id
        )
    except HTTPException as e:
        if e.status_code == 404:
            return ToolReturn({"found": False})
        else:
            raise AgentRunError("Failed to fetch document content: " + e.detail)

    document_path = Path(document_path)
    if document_path.suffix in (".pdf"):
        raw_images = await extract_images_from_pdf_bytes(document_bytes)
        content = [
            BinaryContent(image_bytes, media_type="image/jpeg") for image_bytes in raw_images[:MAX_PDF_ATTACHMENT_PAGES]
        ]
    else:
        upload_file = UploadFile(file=BytesIO(document_bytes), filename=Path(document_path).name)
        html_content = await kb_service.file_extraction.extract_html(upload_file)

        # Trim to avoid polluting context
        trim_length = MAX_PDF_ATTACHMENT_PAGES * AVG_CHARS_PER_PAGE
        if len(html_content) > trim_length:
            html_content = html_content[:trim_length] + "..."
        content = [html_content]

    result = {
        "found": True,
        "file_path": document_path,
        "file_name": Path(document_path).name,
    }

    return ToolReturn(result, content=content)
