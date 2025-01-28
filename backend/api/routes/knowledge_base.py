import boto3
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.ext.asyncio import AsyncSession

from config import settings
from db.session import get_db
from models.knowledge_base import (
    IngestKnowledgeBaseRequest,
    IngestKnowledgeBaseResponse,
    SearchKnowledgeBaseRequest,
    SearchKnowledgeBaseResponse,
)
from services.knowledge_base_service import KnowledgeBaseService

router = APIRouter(prefix="/knowledge-base", tags=["knowledge-base"])


@router.post("/ingest", response_model=IngestKnowledgeBaseResponse)
async def ingest_documents(request: IngestKnowledgeBaseRequest, session: AsyncSession = Depends(get_db)):
    knowledge_base_service = KnowledgeBaseService()
    pass
    try:
        document_ids = await knowledge_base_service.ingest_documents_from_s3(session, request.s3_folder_path)
        return IngestKnowledgeBaseResponse(document_ids=document_ids)
    except Exception as e:
        print(f"Error ingesting documents: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to ingest documents: {str(e)}")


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
    try:
        s3_client = boto3.client(
            "s3",
            aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
            aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
            region_name=settings.AWS_REGION,
        )
        s3_key = f"knowledge-base-uploads/{file.filename}"
        s3_client.upload_fileobj(file.file, settings.s3_bucket_name, s3_key)

        knowledge_base_service = KnowledgeBaseService()
        placeholder_content = f"Placeholder markdown content for {file.filename}"
        doc = await knowledge_base_service.ingest_document(session, placeholder_content)

        return {"message": "File uploaded successfully", "document_id": doc.id}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to upload file: {str(e)}")
