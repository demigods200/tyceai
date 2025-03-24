from collections.abc import Callable
from typing import Any

from tools.generate_document import generate_document_tool
from tools.knowledge_base import knowledge_base_tool

available_tools: list[Callable[..., Any]] = [knowledge_base_tool, generate_document_tool]

tool_registry = {tool.__name__: tool for tool in available_tools}
