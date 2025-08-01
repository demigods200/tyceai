# backend/tests/test_knowledge_base_service.py
from io import BytesIO
from unittest.mock import AsyncMock, Mock, patch

import pytest
from fastapi import UploadFile

from app.services.knowledge_base_service import KnowledgeBaseService


@pytest.fixture
def mock_file_extraction():
    mock = Mock()
    mock.extract_markdown_from_file = AsyncMock(return_value="# Test Document\nThis is test content.")
    mock.split_into_chunks = AsyncMock(return_value=["chunk1", "chunk2"])
    return mock


@pytest.fixture
def knowledge_base_service(mock_file_extraction):
    return KnowledgeBaseService(file_extraction=mock_file_extraction)


@pytest.fixture
def sample_upload_file():
    content = b"test file content"
    return UploadFile(filename="test.md", file=BytesIO(content))


@pytest.mark.asyncio
async def test_ingest_document_markdown(knowledge_base_service, sample_upload_file):
    # Mock the embedding and database operations
    with (
        patch.object(knowledge_base_service, "embed_texts") as mock_embed_texts,
        patch.object(knowledge_base_service, "_save_document_with_tsvector") as mock_save_doc,
        patch.object(knowledge_base_service, "_save_chunks") as mock_save_chunks,
    ):

        # Setup mocks
        mock_embed_texts.return_value = [[0.1, 0.2], [0.3, 0.4]]  # Mock embeddings
        mock_save_doc.return_value = 123  # Mock document ID
        mock_save_chunks.return_value = None

        # Test the function
        await knowledge_base_service.ingest_document(sample_upload_file, "test/path/test.md")

        # Verify calls
        mock_embed_texts.assert_called_once_with(["chunk1", "chunk2"])
        mock_save_doc.assert_called_once()
        mock_save_chunks.assert_called_once_with(123, ["chunk1", "chunk2"], [[0.1, 0.2], [0.3, 0.4]])


@pytest.mark.asyncio
async def test_ingest_document_pdf(knowledge_base_service):
    # Test PDF ingestion path
    pdf_file = UploadFile(filename="test.pdf", file=BytesIO(b"fake pdf content"))

    with (
        patch("services.knowledge_base_service.extract_images") as mock_extract_images,
        patch("services.knowledge_base_service.extract_text_from_pdf") as mock_extract_text,
        patch("services.knowledge_base_service.image_bytes_to_base64_uri") as mock_base64,
        patch.object(knowledge_base_service, "embed_images") as mock_embed_images,
        patch.object(knowledge_base_service, "_save_document_with_tsvector") as mock_save_doc,
        patch.object(knowledge_base_service, "_save_chunks") as mock_save_chunks,
    ):

        # Setup mocks
        mock_extract_images.return_value = [b"image1", b"image2"]
        mock_extract_text.return_value = "PDF text content"
        mock_base64.side_effect = ["data:image/png;base64,img1", "data:image/png;base64,img2"]
        mock_embed_images.return_value = [[0.1, 0.2], [0.3, 0.4]]
        mock_save_doc.return_value = 456

        await knowledge_base_service.ingest_document(pdf_file, "test/path/test.pdf")

        # Verify PDF-specific calls
        mock_extract_images.assert_called_once()
        mock_embed_images.assert_called_once()
        mock_save_chunks.assert_called_once_with(456, ["PDF text content"], [[0.1, 0.2], [0.3, 0.4]])
