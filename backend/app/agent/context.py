from dataclasses import dataclass, field
from typing import List

from sqlalchemy.ext.asyncio import AsyncSession


@dataclass
class Dependencies:
    user_id: str
    user_name: str | None
    db: AsyncSession
    mode: str = "agent"
    toolsets: List[str] = field(default_factory=list)
