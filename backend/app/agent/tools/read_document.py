from __future__ import annotations

import base64
import uuid
from pathlib import Path

from fastapi import HTTPException
from pydantic_ai import AgentRunError, RunContext  # Optional, but not required for smoke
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
    if keep_style:
        try:
            document_path, document_bytes = await kb_service.get_document_content(
                user_id=uuid.UUID(user_id), session=session, document_id=document_id
            )
        except HTTPException as e:
            if e.status_code == 404:
                return {"found": False}, None
            else:
                raise AgentRunError("Failed to fetch document content: " + e.detail)
        content = await _decode_bytes(document_bytes)
    else:
        # Note: Does not work
        document = await kb_service.get_document_by_id(
            user_id=uuid.UUID(user_id), session=session, document_id=document_id
        )
        if not document:
            return {"found": False}, None
        if document.is_folder:
            return {"found": False}, "Document is a folder, not a file"

        s3_key = document.s3_key
        document_path = document.virtual_path
        content = await FileExtraction().extract_html(s3_key)

    return {
        "found": True,
        "file_path": document_path,
        "file_name": Path(document_path).name,
    }, content


async def read_document_tool(ctx: RunContext[Dependencies], document_id: str, keep_style: bool = True):
    """Agent-friendly wrapper that matches the pattern of search_tool."""

    result, content = await read_document(
        document_id=document_id,
        user_id=ctx.deps.user_id,
        session=ctx.deps.db,
        keep_style=keep_style,
    )
    return ToolReturn(result, content=[TextPart(content)])
