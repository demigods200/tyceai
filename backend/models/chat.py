from pydantic import BaseModel
from typing import List

class Message(BaseModel):
    role: str  # 'user' or 'assistant'
    content: str

class ChatRequest(BaseModel):
    message: str
    history: List[Message] = []  # Full chat history sent with each request