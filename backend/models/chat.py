from pydantic import BaseModel
from typing import List, Optional


class Message(BaseModel):
    role: str  # 'user' or 'assistant'
    content: str


class ChatRequest(BaseModel):
    messages: List[Message]
    chat_type: Optional[str] = None
