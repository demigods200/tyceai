from collections.abc import Callable
from typing import Any
from tools.search_knowledge import search_knowledge_base

available_tools: list[Callable[..., Any]] = [search_knowledge_base]

tool_registry = {tool.__name__: tool for tool in available_tools}
