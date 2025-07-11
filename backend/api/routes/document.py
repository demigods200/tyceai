import asyncio
import logging
from datetime import datetime, timezone
from enum import Enum
from io import BytesIO
from typing import Annotated

import boto3
from botocore.exceptions import ClientError
from fastapi import APIRouter, File, HTTPException, Request, UploadFile
from fastapi.responses import PlainTextResponse
from sqlalchemy import select

from config import settings
from db.models import KnowledgeBaseDocumentNew
from db.session import DatabaseSession
from models.document import (
    ConvertDocumentRequest,
    ConvertDocumentRequestV2,
    GenerateDocumentRequest,
    GenerateDocumentResponse,
    ImportDocumentResponse,
)
from services.document_parser.parser import DocumentParser
from services.document_service import DocumentService
from services.file_extraction_service import FileExtraction
from utils.files import TyceFile
from utils.s3 import bucket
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


# DEPRECATED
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


@router.post("/convert-v2")
async def convert_document_v2(
    payload: ConvertDocumentRequestV2, current_user: SupabaseUser, session: DatabaseSession
) -> ImportDocumentResponse:
    """Convert a document using the new knowledge base structure with document ID."""
    document_exists_query = select(KnowledgeBaseDocumentNew).where(KnowledgeBaseDocumentNew.id == payload.document_id)
    document_exists = await session.scalar(document_exists_query)

    if not document_exists:
        raise HTTPException(status_code=404, detail="Document not found")

    if str(document_exists.user_id) != str(current_user.id):
        raise HTTPException(status_code=403, detail="Access denied: You don't have permission to access this document")

    if document_exists.is_folder:
        raise HTTPException(status_code=400, detail="Cannot convert folder - only files can be converted")

    if not document_exists.s3_key:
        raise HTTPException(status_code=400, detail="Document has no associated S3 file")

    try:
        s3_object = bucket.Object(document_exists.s3_key)
        file_response = s3_object.get()
        content = file_response["Body"].read()
    except ClientError as e:
        logger.error(f"Error downloading document {payload.document_id} from S3: {e}")
        raise HTTPException(status_code=500, detail="Failed to download document from storage")

    parser = DocumentParser(BytesIO(content))
    return ImportDocumentResponse(document=parser.parse())


class ConversionFormat(str, Enum):
    MARKDOWN = "markdown"
    HTML = "html"


@router.post("/convert-to-format", response_class=PlainTextResponse)
async def convert_file(
    file: Annotated[UploadFile, File()], request: Request, toFormat: ConversionFormat = ConversionFormat.MARKDOWN
) -> str:
    """Convert an uploaded file to the specified format (markdown or html)."""
    # Retrieve the shared FileExtraction instance from app state
    file_extraction_service: FileExtraction | None = getattr(request.app.state, "file_extraction", None)

    if not file_extraction_service:
        logger.error("FileExtraction service not found in app state.")
        raise HTTPException(status_code=503, detail="File processing service is unavailable.")

    document_service = DocumentService(file_extraction=file_extraction_service)

    if toFormat == ConversionFormat.MARKDOWN:
        content = await document_service.convert_file_to_markdown(file)
    elif toFormat == ConversionFormat.HTML:
        content = await document_service.convert_file_to_html(file)
    else:
        raise HTTPException(status_code=400, detail=f"Unsupported output format: {toFormat}")

    return content
