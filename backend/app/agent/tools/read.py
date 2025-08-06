from __future__ import annotations

import base64
import uuid
from io import BytesIO
from pathlib import Path
from typing import Literal

from fastapi import HTTPException, UploadFile
from pydantic_ai import AgentRunError, RunContext
from pydantic_ai.messages import ToolReturn

from app.agent.context import Dependencies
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

    if format == "html":
        upload_file = UploadFile(file=BytesIO(document_bytes), filename=Path(document_path).name)
        content = await kb_service.file_extraction.extract_html(upload_file)
    elif format == "markdown":
        content = await _decode_bytes(document_bytes)

    # Trim to avoid polluting context
    if len(content) > 1000:
        content = content[:1000] + "..."
    result = {
        "found": True,
        "file_path": document_path,
        "file_name": Path(document_path).name,
    }

    return ToolReturn(result, content=[content])
