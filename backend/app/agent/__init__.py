from typing import List, Tuple

from pydantic_ai import Agent
from pydantic_ai.tools import ToolDefinition

from app.agent.agent import agent
from app.agent.context import Dependencies
from app.db.session import AsyncSessionLocal
from app.utils.users import SupabaseUser


def get_agent(user: SupabaseUser, mode: str, toolsets: List[ToolDefinition]) -> Tuple[Agent, Dependencies]:
    return agent, Dependencies(
        user_id=user.id,
        user_name=user.user_metadata.get("name"),
        db=AsyncSessionLocal(),
        mode=mode,
        toolsets=toolsets,
    )
