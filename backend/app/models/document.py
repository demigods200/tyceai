from dataclasses import dataclass
from datetime import datetime, timezone
from uuid import UUID

from pydantic import BaseModel, Field

from app.models.chat import Message
from app.models.tiptap.node import Document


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
    document_id: UUID


class GetImageUrlRequest(BaseModel):
    keys: list[str]


@dataclass
class ChunkMetadata:
    """Parsed metadata from LLM page extraction."""

    inferences: str = ""  # Extracted inferences block content
    is_visual: bool = False  # True if text_sufficient == NO
    visual_complexity: str = ""  # LOW | MEDIUM | HIGH
    raw: str = ""  # Original unparsed metadata block (for debugging)


@dataclass
class ExtractedChunk:
    """Result from extracting markdown from an image/page."""

    content: str  # Main markdown content (without metadata/inferences blocks)
    metadata: ChunkMetadata  # All parsed metadata in one place
