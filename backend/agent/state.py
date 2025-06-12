from langgraph.prebuilt.chat_agent_executor import AgentState
from sqlalchemy.ext.asyncio import AsyncSession


class CustomState(AgentState):
    user_id: str
    session: AsyncSession
