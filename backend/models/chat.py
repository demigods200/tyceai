from typing import List, Optional

from pydantic import BaseModel


class Message(BaseModel):
    role: str  # 'user' or 'assistant'
    content: str


class ChatRequest(BaseModel):
    messages: List[Message]
    chat_type: Optional[str] = None
