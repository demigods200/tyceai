from datetime import datetime, timezone
from uuid import UUID

from pydantic import BaseModel, Field

from models.chat import Message
from models.tiptap.node import Document


class GenerateDocumentRequest(BaseModel):
    template_url: str
    messages: list[Message]


class GenerateDocumentResponse(BaseModel):
    generated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    document_url: str
    template_url: str


class ImportDocumentResponse(BaseModel):
    document: Document


class ConvertDocumentRequest(BaseModel):
    path: str


class ConvertDocumentRequestV2(BaseModel):
    document_id: UUID
