from dataclasses import dataclass

from sqlalchemy.ext.asyncio import AsyncSession

from app.utils import constants


@dataclass
class Dependencies:
    user_id: str
    user_name: str | None
    db: AsyncSession
    mode: str = "agent"


@dataclass
class ToolAgentDependencies(Dependencies):
    """Extended dependencies used by the agent to track tool usage."""

    calls: int = 0
    max_calls: int = constants.MAX_TOOL_CALLS
