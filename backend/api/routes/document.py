import asyncio
from datetime import datetime, timezone
import logging
from typing import Annotated

from fastapi import APIRouter, File, HTTPException, UploadFile

from models.document import GenerateDocumentRequest, GenerateDocumentResponse, ImportDocumentResponse
from services.document_parser import DocumentParser
from services.document_service import DocumentService

router = APIRouter(prefix="/document", tags=["document"])

""" A `document` is a file that can be opened in an Editor."""

logger = logging.getLogger()
@router.post("/generate")
async def generate_document(
    request: GenerateDocumentRequest,
) -> GenerateDocumentResponse:
    print("request: ", request)
    document_service = DocumentService()

    try:
        # 1. Fetch template and extract prompt fields
        document = await document_service.get_document(request.template_url)
        prompt_fields = document.get_prompt_fields()

        # 2. Generate nodes for each prompt field and replace it with prompt field in-place
        # Using asyncio.gather here to fill all the fields simultaneously
        await asyncio.gather(
            *[
                document_service.fill_prompt_field(field, request.messages)
                for field in prompt_fields
            ]
        )

        # 3. Upload document to S3
        document_name = request.template_url.split("/")[-1].split(".")[0]
        document_id = datetime.now(timezone.utc).strftime("%Y-%m-%d:%H-%M-%S")
        document_url = f"documents/{document_name}_{document_id}.json"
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
async def import_document(
    file: Annotated[UploadFile, File()],
) -> ImportDocumentResponse:
    logger.warning(f"file size {file.size}")
    parser = DocumentParser(file.file)
    return ImportDocumentResponse(document=parser.parse())


@router.post("/convert-to-markdown")
async def convert_file_to_markdown(
    file: Annotated[UploadFile, File()]) -> str:
    """ Convert an uploaded file (PDF, DOCX, MD) to markdown format. """
    document_service = DocumentService()
    markdown_content = await document_service.convert_file_to_markdown(file)
    print("markdown_content: ", markdown_content, "\n\n")
    return markdown_content
