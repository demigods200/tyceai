from dataclasses import dataclass

from sqlalchemy.ext.asyncio import AsyncSession


@dataclass
class Dependencies:
    user_id: str
    user_name: str | None
    db: AsyncSession


@dataclass
class ManualAgentDependencies(Dependencies):
    """Extended dependencies used by the manual agent to track tool usage."""

    calls: int = 0
    max_calls: int = 0
    mode: str = ""
