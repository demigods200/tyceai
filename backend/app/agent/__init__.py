from typing import Literal, Tuple

from pydantic_ai import Agent

from app.agent.agent import agent
from app.agent.context import Dependencies, ManualAgentDependencies
from app.agent.manual_agent import manual_agent
from app.db.session import AsyncSessionLocal
from app.utils.users import SupabaseUser


def get_agent(
    mode: str, user: SupabaseUser, tool_choice: list[Literal["search", "edit"]]
) -> Tuple[Agent, Dependencies]:
    if mode == "manual":
        tool_mode = tool_choice[0] if tool_choice else ""
        return manual_agent, ManualAgentDependencies(
            user_id=user.id,
            user_name=user.user_metadata.get("name"),
            db=AsyncSessionLocal(),
            mode=tool_mode,
        )
    else:
        return agent, Dependencies(
            user_id=user.id,
            user_name=user.user_metadata.get("name"),
            db=AsyncSessionLocal(),
        )


__all__ = ["agent", "manual_agent"]
