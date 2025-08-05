from __future__ import annotations

import base64
import uuid
from io import BytesIO
from pathlib import Path

from fastapi import HTTPException, UploadFile
from pydantic_ai import AgentRunError, RunContext
from pydantic_ai.messages import TextPart, ToolReturn
from sqlalchemy.ext.asyncio import AsyncSession

from app.agent.context import Dependencies
from app.services.file_extraction_service import FileExtraction
from app.services.knowledge_base_service import KnowledgeBaseService


async def _decode_bytes(data: bytes | None) -> str | None:
    """Helper to safely decode binary content to a string.

    Tries UTF-8 first; if that fails, returns a base64-encoded representation so
    the caller can still show or download the file contents without data loss.
    """
    if data is None:
        return None

    try:
        return data.decode("utf-8")
    except UnicodeDecodeError:
        # Binary file – return base64 to avoid corrupt output
        return base64.b64encode(data).decode()


async def read_document(
    document_id: str,
    user_id: str,
    session: AsyncSession,
    keep_style: bool = True,
):
    """Retrieve a single knowledge-base document.

    Args:
        document_id: UUID string for the document to fetch.
        user_id: UUID string of the requesting user (access control).
        session: Active async SQLAlchemy session.

    Returns:
        Mapping with keys ``file_path`` and ``content`` (text or base64 string).
    """
    kb_service = KnowledgeBaseService()
    try:
        document_path, document_bytes = await kb_service.get_document_content(
            user_id=uuid.UUID(user_id), session=session, document_id=document_id
        )
    except HTTPException as e:
        if e.status_code == 404:
            return {"found": False}, None
        else:
            raise AgentRunError("Failed to fetch document content: " + e.detail)

    if keep_style:
        content = await _decode_bytes(document_bytes)
    else:
        upload_file = UploadFile(file=BytesIO(document_bytes), filename=Path(document_path).name)
        content = await FileExtraction().extract_markdown_from_file(upload_file)

    # Trim to avoid polluting context
    if len(content) > 1000:
        content = content[:1000] + "..."
    return {
        "found": True,
        "file_path": document_path,
        "file_name": Path(document_path).name,
    }, content


async def read_tool(ctx: RunContext[Dependencies], document_id: str, keep_style: bool = True):
    """
    Read and retrieve the content of a specific document from the knowledge base.
    This tool is to be triggered when you want to read a specific file and you already have the
    document_id of the document you want to read.

    The content can be returned in two formats:
    - With styling preserved (keep_style=True): Returns the raw document content as-is
    - Without styling (keep_style=False): Extracts and returns clean markdown content

    Args:
        document_id (str): The UUID string identifier of the document to read from the
            knowledge base. This should be a valid document ID that exists in the system.
        keep_style (bool, optional): Whether to preserve the original document styling.

    Returns:
        ToolReturn: A structured response containing:
            - result: Dictionary with document metadata (found, file_path, file_name)
            - content: List containing a TextPart with the document content as string

    Note:
        - Binary files (like images) will be returned as base64-encoded strings to prevent
          data corruption
    """

    result, content = await read_document(
        document_id=document_id,
        user_id=ctx.deps.user_id,
        session=ctx.deps.db,
        keep_style=keep_style,
    )
    return ToolReturn(result, content=[TextPart(content)])
