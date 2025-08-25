from dataclasses import dataclass, field
from typing import List, Literal

from sqlalchemy.ext.asyncio import AsyncSession


@dataclass
class Dependencies:
    user_id: str
    user_name: str | None
    db: AsyncSession
    document_id: str | None
    document_path: str | None
    search_path: str = ""
    mode: Literal["agent", "manual"] = "agent"
    toolsets: list[Literal["edit", "search"]] = field(default_factory=list)
