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
    mode: Literal["agent", "manual"] = "agent"
    toolsets: List[str] = field(default_factory=list)
