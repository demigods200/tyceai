from langgraph.prebuilt.chat_agent_executor import AgentState as LangAgentState
from sqlalchemy.ext.asyncio import AsyncSession


class AgentState(LangAgentState):
    user_id: str
    username: str
    session: AsyncSession
