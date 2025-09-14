import uuid
from pathlib import Path
from typing import List

from pydantic_ai import RunContext
from pydantic_ai.messages import ToolReturn

from app.agent.context import Dependencies
from app.db.session import get_db_session
from app.services.knowledge_base_service import KnowledgeBaseService


async def list_tool(
    ctx: RunContext[Dependencies],
    path: str,
    depth: int = 0,
) -> ToolReturn:
    """
    Browse and enumerate files/folders in the knowledge base to discover candidates.
    Use this tool to *find documents by metadata* (name, extension, modified date,
    parent folder) and to obtain `document_id`s for a subsequent `read_document` call.

    When to call this (choose `list_tool` over content `search`):
    - The user wants to **see what exists** in a folder or the whole tree.
    - The user asks to **open/inspect a specific file by name** but the path is unknown.
    - You need the **newest/latest** file (e.g., most recent minutes, latest backup).
    - You need all files of a **given type/extension** (PDFs, PNGs, .ipynb, .xlsx).
    - The target is likely **binary** (slides/images/spreadsheets) where content search
      is unreliable or unavailable.
    - You can chain together different list tool calls with low depth to get the required files while avoiding listing the entire tree.
    - You must **confirm existence** of a file and retrieve its `document_id` to read.

    Typical flows:
    - "Find the most recent architecture minutes and open it" ->
        1) list_tool(path="documents/teams/architecture/minutes/", depth=0)
        2) pick item with latest modified_at -> read_document(document_id=...)
    - "Do we have CHANGELOG_v2.4.0.md anywhere? Open it if found" ->
        1) list_tool(path="documents/", depth=0) -> filter by name
        2) read_document(document_id=...)
    - "Show all PDFs in HR policies; then open the maternity leave policy" ->
        1) list_tool(path="documents/HR/policies/", depth=1) -> filter extension=".pdf"
        2) read_document(document_id=...)

    Args:
        path (str):
            Folder path to enumerate, relative to the KB root "documents/".
            If the exact folder is unknown, use "documents/" and filter results.
        depth (int, optional):
            0 -> list recursively (full subtree).
            >0 -> limit recursion to that many nested levels.

    Returns:
        ToolReturn
            result: {
              "items": [List of Documents]
            }
    """

    user_id = uuid.UUID(ctx.deps.user_id)

    async with get_db_session() as session:
        items = await KnowledgeBaseService().list_by_path(
            user_id=user_id,
            session=session,
            path=path,
            include_folders=True,
            depth=depth,
        )

    serialized_items: List[dict] = [
        {
            "name": item.name,
            "path": item.path,
            "document_id": item.document_id,
            "extension": "folder" if item.isFolder else Path(item.path).suffix,
            "modified_at": item.uploadDate,
        }
        for item in items
    ]

    return ToolReturn({"items": serialized_items})
