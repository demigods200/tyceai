import uuid
from pathlib import Path
from typing import List

from pydantic_ai import RunContext
from pydantic_ai.messages import ToolReturn

from app.agent.context import Dependencies
from app.services.knowledge_base_service import KnowledgeBaseService


async def list_tool(
    ctx: RunContext[Dependencies],
    path: str,
    depth: int = 0,
) -> ToolReturn:
    """
    LIST the files / folders inside the knowledge-base directory tree.
    ─────────────────────────────────────────────────────────────────────────────
    Use when the user wants to see what exists in the knowledge base. This tool could
    be triggered when the agent wants to see what files are available in the knowledge base.
    This tool can be used to get the document_id of documents to be used with read tool.
    Useful when you want to look for specific documents, or look for any documents that are
    not found through searching.

    Args:
        path (str) :
            Folder path whose contents you need to enumerate. Root is at "documents/".

        depth (int, optional) :
            - 0 -> list *recursively* (full subtree).
            - >0 -> limit recursion to that many nested levels.

    Returns:
        ToolReturn
            - `result`: `{ "items": [ … ] }`, where each item includes:
                - `name`        : str   - file/folder name
                - `path`        : str   - absolute KB path
                - `document_id` : str | None - UUID of the document or folder
                - `extension`   : str   - file extension if a file, else "folder"
    """

    user_id = uuid.UUID(ctx.deps.user_id)
    session = ctx.deps.db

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
        }
        for item in items
    ]

    return ToolReturn({"items": serialized_items})
