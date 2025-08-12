from typing import Tuple

from pydantic_ai import Agent

from app.agent.agent import agent
from app.agent.context import Dependencies
from app.db.session import AsyncSessionLocal
from app.utils.users import SupabaseUser


def get_agent(mode: str, user: SupabaseUser) -> Tuple[Agent, Dependencies]:
    return agent, Dependencies(
        user_id=user.id,
        user_name=user.user_metadata.get("name"),
        db=AsyncSessionLocal(),
        mode=mode,
    )
