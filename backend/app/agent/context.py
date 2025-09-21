from dataclasses import dataclass, field
from typing import Literal


@dataclass
class Dependencies:
    user_id: str
    user_name: str | None
    document_id: str | None
    document_path: str | None
    search_filters: list[str] = field(default_factory=list)
    mode: Literal["agent", "manual"] = "agent"
    toolset_choice: list[Literal["edit", "search"]] = field(default_factory=list)
