from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Literal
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


class ImageMetadata(BaseModel):
    """Structured metadata about the page's visual complexity."""

    visual_complexity: Literal["LOW", "MEDIUM", "HIGH"] = Field(
        description=(
            "Assessment of visual complexity:\n"
            "- LOW: Primarily text, simple tables. Text captures 90%+ information.\n"
            "- MEDIUM: Mix of text and visuals. Text captures 60-90%.\n"
            "- HIGH: Visuals essential, spatial relationships critical. Text captures <60%."
        )
    )

    reason: str = Field(description="One-line explanation for the visual_complexity rating")

    text_sufficient: Literal["YES", "NO"] = Field(
        description="Can this page be fully understood from text/inferences alone?"
    )


class MarkdownExtractionResponse(BaseModel):
    """Complete structured response from image-to-markdown extraction."""

    markdown_content: str = Field(description="Clean Markdown transcription (without metadata/inferences blocks)")

    inferences: list[str] = Field(
        default_factory=list,
        description=(
            "Extracted key facts: quantitative, specifications, requirements, "
            "temporal, responsibilities, spatial/layout, risk/legal"
        ),
    )

    metadata: ImageMetadata = Field(description="Page visual characteristics metadata")
