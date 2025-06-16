import logging
from datetime import datetime

from langchain.chat_models import init_chat_model
from langchain.prompts import SystemMessagePromptTemplate
from langchain_community.tools import DuckDuckGoSearchResults, RequestsGetTool
from langchain_community.utilities import TextRequestsWrapper
from langgraph.prebuilt import create_react_agent

from agent.state import AgentState
from agent.tools.generate import generate_tool
from agent.tools.knowledge_base import knowledge_base_tool

logger = logging.getLogger(__name__)

duckduck_go_tool = DuckDuckGoSearchResults(
    output_format="json", handle_tool_error="Can't reach to search service right now. Try later"
)
get_request_tool = RequestsGetTool(requests_wrapper=TextRequestsWrapper(), allow_dangerous_requests=True)

model = init_chat_model("gpt-4.1", model_provider="openai", temperature=0.1)
tools = [generate_tool, knowledge_base_tool, duckduck_go_tool, get_request_tool]

SYSTEM_PROMPT = """
You are Tyce. You help People to Research, Create and Edit Documents.
User's name is {username}
Current Date and Time is {date}
You are an agent - please keep going until the user’s query is completely resolved, before ending your turn and yielding back to the user. Only terminate your turn when you are sure that the problem is solved.
You MUST plan extensively before each function call, and reflect extensively on the outcomes of the previous function calls. DO NOT do this entire process by making function calls only, as this can impair your ability to solve the problem and think insightfully.
Only use the requests_get tool to visit links from duckduckgo_results_json
NEVER OUTPUT HTML
""".strip()


def _get_datetime():
    now = datetime.now()
    return now.strftime("%m/%d/%Y, %H:%M:%S")


def prompt(state: AgentState):
    username = state.get("username")
    prompt = SystemMessagePromptTemplate.from_template(SYSTEM_PROMPT)
    return [prompt.format(date=_get_datetime(), username=username)] + list(state["messages"])


agent = create_react_agent(
    model=model.bind_tools(tools, parallel_tool_calls=False),
    tools=tools,
    prompt=prompt,
    state_schema=AgentState,
)
