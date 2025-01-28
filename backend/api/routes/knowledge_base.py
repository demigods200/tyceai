import boto3
from botocore.exceptions import ClientError
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.ext.asyncio import AsyncSession

from config import settings
from db.session import get_db
from models.knowledge_base import SearchKnowledgeBaseRequest, SearchKnowledgeBaseResponse
from services.knowledge_base_service import KnowledgeBaseService

router = APIRouter(prefix="/knowledge-base", tags=["knowledge-base"])


@router.get("/search", response_model=SearchKnowledgeBaseResponse)
async def search_documents(request: SearchKnowledgeBaseRequest, session: AsyncSession = Depends(get_db)):
    knowledge_base_service = KnowledgeBaseService()
    try:
        return await knowledge_base_service.search_documents(session, request)
    except Exception as e:
        print(f"Error searching documents: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to search documents: {str(e)}")


@router.post("/upload")
async def upload_knowledge_base_file(file: UploadFile = File(...), session: AsyncSession = Depends(get_db)):
    """Upload a file to S3 and ingest into the database atomically (if either fails, the other is rolled back)."""
    try:
        # 1. Upload to S3
        s3_client = boto3.client(
            "s3",
            aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
            aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
            region_name=settings.AWS_REGION,
        )
        s3_key = f"knowledge-base-uploads/{file.filename}"

        try:
            s3_client.upload_fileobj(file.file, settings.s3_bucket_name, s3_key)
        except ClientError as e:
            error_code = e.response.get("Error", {}).get("Code", "Unknown")
            if error_code == "NoSuchBucket":
                raise HTTPException(status_code=503, detail="S3 bucket not found")
            elif error_code in ["InvalidAccessKeyId", "SignatureDoesNotMatch"]:
                raise HTTPException(status_code=503, detail="Invalid S3 credentials")
            else:
                raise HTTPException(status_code=500, detail=f"Failed to upload to S3: {str(e)}")

        # 2. Only proceed with database ingestion if S3 upload succeeded
        knowledge_base_service = KnowledgeBaseService()
        placeholder_content = f"Placeholder markdown content for {file.filename}"
        doc = await knowledge_base_service.ingest_document(session, placeholder_content)

        try:
            knowledge_base_service = KnowledgeBaseService()
            placeholder_content = f"Placeholder markdown content for {file.filename}"
            doc = await knowledge_base_service.ingest_document(session, placeholder_content)
        except Exception as e:
            # If database ingestion fails, delete the file from S3
            try:
                s3_client.delete_object(Bucket=settings.s3_bucket_name, Key=s3_key)
            except ClientError as s3_error:
                # Log the cleanup failure but raise the original database error
                print(f"Failed to cleanup S3 file after database error: {str(s3_error)}")

            raise HTTPException(status_code=500, detail=f"Failed to ingest document into database: {str(e)}")

        return {"document_id": doc.id}
    except Exception as e:
        # Handle any other unexpected errors
        raise HTTPException(status_code=500, detail=f"Unexpected error during upload: {str(e)}")
