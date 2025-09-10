from dataclasses import dataclass, field
from typing import Literal

from sqlalchemy.ext.asyncio import AsyncSession


@dataclass
class Dependencies:
    user_id: str
    user_name: str | None
    db: AsyncSession
    document_id: str | None
    document_path: str | None
    search_filters: list[str] = field(default_factory=list)
    mode: Literal["agent", "manual"] = "agent"
    toolsets: list[Literal["edit", "search"]] = field(default_factory=list)
