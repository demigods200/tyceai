import boto3
from fastapi import HTTPException, UploadFile

from app.config import settings
from app.models.tiptap.node import Document
from app.services.file_extraction_service import FileExtraction


class DocumentService:
    def __init__(self, file_extraction: FileExtraction = FileExtraction()):
        self.s3_client = boto3.client(
            "s3",
            aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
            aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
            region_name=settings.AWS_REGION,
            endpoint_url=settings.s3_endpoint,
        )
        self.file_extraction = file_extraction

    async def get_document(self, template_url: str) -> Document:
        try:
            response = self.s3_client.get_object(Bucket=settings.s3_bucket_name, Key=template_url)
            document = Document.model_validate_json(response["Body"].read().decode("utf-8"))
            return document
        except Exception as e:
            print(f"Error reading template from S3: {str(e)}")
            raise

    async def save_document(self, document_key: str, document: Document) -> None:
        try:
            self.s3_client.put_object(
                Bucket=settings.s3_bucket_name,
                Key=document_key,
                Body=document.model_dump_json(warnings="none", exclude_none=True),
                ContentType="application/json",
            )
        except Exception as e:
            print(f"Error saving document to S3: {str(e)}")
            raise e

    async def convert_file_to_markdown(self, file: UploadFile) -> str:
        """Delegate to the file extraction service for conversion"""
        if not self.file_extraction:
            raise HTTPException(status_code=503, detail="File processing service unavailable")
        return await self.file_extraction.extract_markdown_from_file(file)

    async def convert_file_to_html(self, file: UploadFile) -> str:
        """Delegate to the file extraction service for HTML conversion"""
        if not self.file_extraction:
            raise HTTPException(status_code=503, detail="File processing service unavailable")
        return await self.file_extraction.extract_html(file)
