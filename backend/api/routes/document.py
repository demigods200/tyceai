import asyncio
import logging
from datetime import datetime, timezone
from io import BytesIO
from typing import Annotated

import boto3
from fastapi import APIRouter, File, HTTPException, Request, UploadFile
from fastapi.responses import PlainTextResponse

from config import settings
from models.document import (
    ConvertDocumentRequest,
    GenerateDocumentRequest,
    GenerateDocumentResponse,
    ImportDocumentResponse,
)
from services.document_parser.parser import DocumentParser
from services.document_service import DocumentService
from services.file_extraction_service import FileExtraction
from utils.files import TyceFile
from utils.users import SupabaseUser

router = APIRouter(prefix="/document", tags=["document"], redirect_slashes=False)

""" A `document` is a file that can be opened in an Editor."""

logger = logging.getLogger()


@router.post("/generate")
async def generate_document(
    request: GenerateDocumentRequest,
) -> GenerateDocumentResponse:
    document_service = DocumentService()

    try:
        # 1. Fetch template and extract prompt fields
        document = await document_service.get_document(request.template_url)
        prompt_fields = document.get_prompt_fields()

        # 2. Generate nodes for each prompt field and replace it with prompt field in-place
        # Using asyncio.gather here to fill all the fields simultaneously
        await asyncio.gather(*[document_service.fill_prompt_field(field, request.messages) for field in prompt_fields])

        # 3. Upload document to S3
        document_name = request.template_url.split("/")[-1].split(".")[0]
        document_id = datetime.now(timezone.utc).strftime("%Y-%m-%d:%H-%M-%S")
        document_url = f"documents/{document_name}_{document_id}.{TyceFile.Document}"
        await document_service.save_document(document_url, document)

        return GenerateDocumentResponse(
            generated_at=datetime.now(timezone.utc),
            document_url=document_url,
            template_url=request.template_url,
        )

    except Exception as e:
        print(f"Error generating document: {str(e)}")
        raise HTTPException(status_code=500, detail="Failed to generate document")


@router.post("/import")
async def import_document(file: Annotated[UploadFile, File()]) -> ImportDocumentResponse:
    logger.warning(f"file size {file.size}")
    parser = DocumentParser(file.file)
    return ImportDocumentResponse(document=parser.parse())


@router.post("/convert")
async def convert_document(payload: ConvertDocumentRequest, current_user: SupabaseUser) -> ImportDocumentResponse:
    s3_client = boto3.client(
        "s3",
        aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
        aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
        region_name=settings.AWS_REGION,
        endpoint_url=settings.s3_endpoint,
    )

    file = s3_client.get_object(Bucket=settings.s3_bucket_name, Key=f"{current_user.id}/{payload.path}")
    content = file.get("Body").read()
    parser = DocumentParser(BytesIO(content))
    return ImportDocumentResponse(document=parser.parse())


@router.post("/convert-to-markdown", response_class=PlainTextResponse)
async def convert_file_to_markdown(file: Annotated[UploadFile, File()], request: Request) -> str:
    """Convert an uploaded file (PDF, DOCX, MD) to markdown format."""
    # Retrieve the shared FileExtraction instance from app state
    file_extraction_service: FileExtraction | None = getattr(request.app.state, "file_extraction", None)

    if not file_extraction_service:
        logger.error("FileExtraction service not found in app state.")
        raise HTTPException(status_code=503, detail="File processing service is unavailable.")

    document_service = DocumentService(file_extraction=file_extraction_service)
    markdown_content = await document_service.convert_file_to_markdown(file)
    return markdown_content


@router.post("/convert-to-html", response_class=PlainTextResponse)
async def convert_file_to_html(file: Annotated[UploadFile, File()], request: Request) -> str:
    """Convert an uploaded file (PDF, DOCX, MD) to html format."""
    # Retrieve the shared FileExtraction instance from app state
    file_extraction_service: FileExtraction | None = getattr(request.app.state, "file_extraction", None)

    if not file_extraction_service:
        logger.error("FileExtraction service not found in app state.")
        raise HTTPException(status_code=503, detail="File processing service is unavailable.")

    document_service = DocumentService(file_extraction=file_extraction_service)
    html_content = await document_service.convert_file_to_html(file)
    return html_content
