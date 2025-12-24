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


class PageMarkdownExtractionResponse(BaseModel):
    """Structured response for a single page in a batch extraction."""

    page_index: int = Field(description="Zero-based index of this page in the batch (0, 1, 2, ...)")

    markdown_content: str = Field(description="Clean Markdown transcription for this specific page")

    inferences: list[str] = Field(
        default_factory=list,
        description="Extracted key facts from this page",
    )

    metadata: ImageMetadata = Field(description="Visual characteristics metadata for this page")


class BatchMarkdownExtractionResponse(BaseModel):
    """Complete structured response from batch image-to-markdown extraction."""

    pages: list[PageMarkdownExtractionResponse] = Field(
        description="Extraction results for each page in the batch, ordered by page_index"
    )

    def validate_batch_size(self, expected_size: int) -> None:
        """Validate that all pages were processed."""
        if len(self.pages) != expected_size:
            raise ValueError(f"Batch extraction incomplete: expected {expected_size} pages, got {len(self.pages)}")

        # Verify page indices are sequential and complete
        indices = sorted([p.page_index for p in self.pages])
        expected_indices = list(range(expected_size))
        if indices != expected_indices:
            raise ValueError(
                f"Batch extraction has missing or duplicate pages. "
                f"Expected indices {expected_indices}, got {indices}"
            )
