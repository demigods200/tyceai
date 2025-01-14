from datetime import datetime, timezone
from typing import List

from pydantic import BaseModel, Field

from models.chat import Message


class GenerateDocumentRequest(BaseModel):
    template_url: str
    messages: List[Message]


class GenerateDocumentResponse(BaseModel):
    generated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    document_url: str
    template_url: str
