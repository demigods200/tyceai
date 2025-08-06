import uuid
from pathlib import Path
from typing import List

from pydantic_ai import RunContext
from pydantic_ai.messages import ToolReturn

from app.agent.context import Dependencies
from app.services.knowledge_base_service import KnowledgeBaseService


async def list_tool(
    ctx: RunContext[Dependencies],
    path: str = "documents",
    depth: int = 0,
):
    """List documents and/or folders from the user's knowledge-base.

    Args:
        path: Path within the KB to list. Root is "documents".

    Returns:
        ToolReturn: `result` key contains an `items` list where each item has the keys
        defined by `ListByPathItemResponse` (name, type, document_id, etc.).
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
