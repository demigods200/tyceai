from typing import Literal, Tuple

from pydantic_ai import Agent

from app.agent.agent import agent
from app.agent.context import Dependencies, ToolAgentDependencies
from app.agent.edit_agent import edit_agent
from app.agent.search_agent import search_agent
from app.db.session import AsyncSessionLocal
from app.utils.users import SupabaseUser


def get_agent(mode: str, user: SupabaseUser) -> Tuple[Agent, Dependencies]:
    if mode == "search":
        return search_agent, ToolAgentDependencies(
            user_id=user.id,
            user_name=user.user_metadata.get("name"),
            db=AsyncSessionLocal(),
        )
    if mode == "edit":
        return edit_agent, ToolAgentDependencies(
            user_id=user.id,
            user_name=user.user_metadata.get("name"),
            db=AsyncSessionLocal(),
        )
    return agent, Dependencies(
        user_id=user.id,
        user_name=user.user_metadata.get("name"),
        db=AsyncSessionLocal(),
    )
