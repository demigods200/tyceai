from pydantic import BaseModel
from typing import List

class Message(BaseModel):
    role: str  # 'user' or 'assistant'
    content: str

class ChatRequest(BaseModel):
    messages: List[Message]  # Changed to only contain messages list