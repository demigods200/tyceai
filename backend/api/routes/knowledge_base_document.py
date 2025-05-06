import asyncio
import io
import logging
import zipfile
from datetime import datetime, timedelta
from io import BytesIO

import boto3
from botocore.exceptions import ClientError
from fastapi import APIRouter, File, Form, HTTPException, Query, Request, Response, UploadFile
from pypdf import PdfReader
from sqlalchemy.ext.asyncio import async_sessionmaker

from config import settings
from db.session import DatabaseSession, engine
from models.knowledge_base_document import (
    DownloadDocumentRequest,
    ListDocumentsResponse,
    ListDocumentsSortBy,
    OrderDirection,
    RenameDocumentRequest,
    SearchKnowledgeBaseRequest,
    SearchKnowledgeBaseResponse,
    UploadKnowledgeBaseResponse,
)
from models.s3 import S3Folder
from scheduler import scheduler
from services.file_extraction_service import FileExtraction
from services.knowledge_base_service import KnowledgeBaseService
from utils.constants import MAX_PDF_KB_PAGES
from utils.supabase import SupabaseUser

"""A `knowledge-base-document` is a file that is stored in the Knowledge Base - synced S3 and PostgresQL database."""

router = APIRouter(prefix="/knowledge-base-document", tags=["knowledge-base-document"], redirect_slashes=False)


logger = logging.getLogger(__name__)


def ingest_document_job(file_copy: UploadFile, s3_key: str):
    """Background job for ingesting/re-ingesting a document (when document is saved in Editor)."""
    session_maker = async_sessionmaker(engine, expire_on_commit=False)
    session = session_maker()
    try:
        knowledge_base_service = KnowledgeBaseService()
        asyncio.run(knowledge_base_service.ingest_document(session, file_copy, s3_key))
        logger.info(f"Background ingestion job for {s3_key} completed successfully.")
    except Exception as e:
        logger.error(f"Background ingestion job for {s3_key} failed: {e}", exc_info=True)


@router.post("/", response_model=UploadKnowledgeBaseResponse)
async def upload_knowledge_base_file(
    current_user: SupabaseUser,
    request: Request,
    force: bool = False,
    path: str = Form(...),
    file: UploadFile = File(...),
):
    """Upload a file to S3 and ingest into the database atomically (if either fails, the other is rolled back)."""
    if not file.filename:
        raise HTTPException(status_code=400, detail="File must have a filename.")

    if not S3Folder.validate_extension(file.filename, S3Folder.KNOWLEDGE_BASE_UPLOADS):
        allowed = S3Folder.get_extensions(S3Folder.KNOWLEDGE_BASE_UPLOADS)
        raise HTTPException(status_code=400, detail=f"Invalid file extension. Allowed: {', '.join(allowed)}.")

    if file.filename.endswith(".pdf"):
        reader = PdfReader(file.file)
        num_pages = len(reader.pages)
        if num_pages > MAX_PDF_KB_PAGES:
            raise HTTPException(status_code=400, detail=f"We only support PDFs up to {MAX_PDF_KB_PAGES} pages.")
        file.file.seek(0)

    try:
        file_extraction_service: FileExtraction | None = getattr(request.app.state, "file_extraction", None)
        if not file_extraction_service:
            logger.error("FileExtraction service not found in app state during upload.")
            raise HTTPException(status_code=503, detail="File processing service is unavailable.")

        # The file pointer is reset once its read, so we keep a copy of the file content in memory as we need it twice
        file_content = await file.read()

        # 1. Upload to S3
        s3_client = boto3.client(
            "s3",
            aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
            aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
            region_name=settings.AWS_REGION,
            endpoint_url=settings.s3_endpoint,
        )

        s3_key = "/".join([current_user.id, path, file.filename])
        try:
            s3_client.upload_fileobj(
                BytesIO(file_content), settings.s3_bucket_name, s3_key, ExtraArgs={"ContentType": file.content_type}
            )
        except ClientError as e:
            error_code = e.response.get("Error", {}).get("Code", "Unknown")
            if error_code == "NoSuchBucket":
                raise HTTPException(status_code=503, detail="S3 bucket not found")
            elif error_code in ["InvalidAccessKeyId", "SignatureDoesNotMatch"]:
                raise HTTPException(status_code=503, detail="Invalid S3 credentials")
            else:
                raise HTTPException(status_code=500, detail=f"Failed to upload to S3: {str(e)}")

        file_copy = UploadFile(filename=file.filename, file=BytesIO(file_content))
        try:
            _ = s3_client.head_object(Bucket=settings.s3_bucket_name, Key=s3_key)
            is_old = True
        except (s3_client.exceptions.NoSuchKey, s3_client.exceptions.ClientError):
            is_old = False

        unique_key = s3_key
        if is_old and not force:
            file_path, ext = s3_key.rsplit(".", 1)
            counter = 0
            while True:
                counter += 1
                unique_key = f"{file_path} ({counter}).{ext}"
                try:
                    _ = s3_client.head_object(Bucket=settings.s3_bucket_name, Key=unique_key)
                except (s3_client.exceptions.NoSuchKey, s3_client.exceptions.ClientError):
                    break

        job_id = f"{s3_key}-ingestion"
        if scheduler.get_job(job_id):
            scheduler.remove_job(job_id)

        next_run_time = datetime.now() + timedelta(seconds=5)
        if is_old:
            next_run_time = datetime.now() + timedelta(minutes=1)

        job = scheduler.add_job(
            ingest_document_job,
            args=(file_copy, s3_key),
            id=job_id,
            next_run_time=next_run_time,
        )
        logger.warning(f"triggered job at {datetime.now()}")
        return {"file_path": "/".join(s3_key.split("/")[1:])}
    except Exception as e:
        # Handle any other unexpected errors
        logger.error(e, exc_info=True)
        raise HTTPException(status_code=500, detail=f"Unexpected error during upload: {str(e)}")


@router.delete("/{file_path:path}")
async def delete_knowledge_base_file(
    current_user: SupabaseUser, file_path: str, is_folder: bool, session: DatabaseSession
):
    """Delete a file from S3 and database atomically."""
    try:
        file_path = f"{current_user.id}/{file_path}"
        s3_client = boto3.resource(
            "s3",
            aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
            aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
            region_name=settings.AWS_REGION,
            endpoint_url=settings.s3_endpoint,
        )

        # 1. Delete from database first
        knowledge_base_service = KnowledgeBaseService()
        await knowledge_base_service.delete_document(session, file_path)

        # 2. Delete scheduled job if exists
        job_id = f"{file_path}-ingestion"
        if scheduler.get_job(job_id):
            scheduler.pause_job(job_id)
            scheduler.remove_job(job_id)

        # 3. Delete from S3
        try:
            if is_folder:
                # Delete all the files in the folder because you can't delete folder
                bucket = s3_client.Bucket(settings.s3_bucket_name)
                bucket.objects.filter(Prefix=file_path).delete()
            else:
                s3_client.Object(bucket_name=settings.s3_bucket_name, key=file_path).delete()
        except ClientError as e:
            # If S3 deletion fails, we should try to restore the database record
            try:
                await session.rollback()
                raise HTTPException(
                    status_code=500,
                    detail=f"Failed to delete from S3, operation rolled back: {str(e)}",
                )
            except Exception as restore_error:
                # CRITICAL ERROR - we couldn't restore DB consistency, it's in an inconsistent state
                raise HTTPException(
                    status_code=500,
                    detail=f"CRITICAL error: S3 deletion failed and database rollback failed. Manual intervention required. {str(restore_error)}",
                )

        return Response(status_code=204)
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error deleting document: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to delete document: {str(e)}")


@router.get("/list", response_model=ListDocumentsResponse)
async def list_documents_endpoint(
    current_user: SupabaseUser,
    session: DatabaseSession,
    sort_by: ListDocumentsSortBy = Query(
        default=ListDocumentsSortBy.LAST_OPENED_AT,
        description="Field to sort documents by.",
    ),
    order: OrderDirection = Query(default=OrderDirection.DESC, description="Sort direction (asc or desc)."),
    limit: int | None = Query(default=100, ge=1, le=1000, description="Maximum number of documents to return."),
):
    """Lists documents for the current user with optional sorting, ordering, and limiting."""
    knowledge_base_service = KnowledgeBaseService()
    try:
        documents = await knowledge_base_service.list_documents(
            user_id=current_user.id,
            session=session,
            sort_by=sort_by,
            order=order,
            limit=limit,
        )
        for doc in documents:
            doc.file_path = "/".join(doc.file_path.split("/")[1:])

        return ListDocumentsResponse(documents=documents)
    except Exception as e:
        logger.error(f"Error listing documents: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to list documents")


@router.post("/search", response_model=SearchKnowledgeBaseResponse)
async def search_documents(request: SearchKnowledgeBaseRequest, current_user: SupabaseUser, session: DatabaseSession):
    knowledge_base_service = KnowledgeBaseService()
    try:
        return await knowledge_base_service.search_documents(current_user.id, session, request)
    except Exception as e:
        print(f"Error searching documents: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to search documents: {str(e)}")


@router.post("/rename", response_model=str)
async def rename_knowledge_base_file(
    request: RenameDocumentRequest,
    current_user: SupabaseUser,
    session: DatabaseSession,
):
    """
    Renames a knowledge base document file in S3 and updates the database record.
    """
    knowledge_base_service = KnowledgeBaseService()
    try:
        await knowledge_base_service.rename_document(
            session=session,
            user_id=current_user.id,
            old_key=request.old_key,
            new_key=request.new_key,
        )
        return request.new_key
    except HTTPException as http_exc:
        # Re-raise HTTPExceptions raised by the service
        raise http_exc
    except Exception as e:
        logger.error(f"Unexpected error in rename endpoint: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="An unexpected error occurred during file renaming.")


@router.post("/download")
async def download_document(request_body: DownloadDocumentRequest, current_user: SupabaseUser):
    keys = request_body.keys

    if not keys:
        return Response()

    s3_client = boto3.client(
        "s3",
        aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
        aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
        region_name=settings.AWS_REGION,
        endpoint_url=settings.s3_endpoint,
    )

    if len(keys) == 1:
        key = keys[0]
        file = s3_client.get_object(Bucket=settings.s3_bucket_name, Key=f"{current_user.id}/{key}")
        content = file.get("Body").read()
        content_type = file.get("ContentType", "application/octet-stream")
        return Response(content, media_type=content_type)

    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, mode="w") as archive:
        for key in keys:
            file = s3_client.get_object(Bucket=settings.s3_bucket_name, Key=f"{current_user.id}/{key}")
            content = file.get("Body").read()
            content_type = file.get("ContentType", "application/octet-stream")
            archive.writestr(key.split("/")[-1], content)

    return Response(
        buffer.getvalue(),
        headers={"Content-Disposition": "attachment; filename=download.zip"},
        media_type="application/zip",
    )
