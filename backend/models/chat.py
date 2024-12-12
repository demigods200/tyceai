from typing import List

from pydantic import BaseModel


class Message(BaseModel):
    role: str  # 'user' or 'assistant'
    content: str


class ChatRequest(BaseModel):
    messages: List[Message]


class GenerateQuestionsRequest(BaseModel):
    template_url: str
    messages: List[Message]
