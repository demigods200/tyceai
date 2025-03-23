from collections.abc import Callable
from typing import Any

from tools.knowledge_base import knowledge_base_tool

available_tools: list[Callable[..., Any]] = [knowledge_base_tool]

tool_registry = {tool.__name__: tool for tool in available_tools}
