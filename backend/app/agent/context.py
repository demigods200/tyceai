from dataclasses import dataclass, field
from typing import Literal

from lxml.html import HtmlElement


@dataclass
class Dependencies:
    user_id: str
    user_name: str | None
    document_id: str | None
    document_path: str | None
    document: HtmlElement | None = None
    search_filters: list[str] = field(default_factory=list)
    mode: Literal["agent", "manual"] = "agent"
    toolset_choice: list[Literal["edit", "search"]] = field(default_factory=list)
