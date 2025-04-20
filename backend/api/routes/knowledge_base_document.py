import logging
from datetime import datetime, timedelta
from io import BytesIO
from typing import Optional

import boto3
from botocore.exceptions import ClientError
from fastapi import APIRouter, File, Form, HTTPException, Query, Request, Response, UploadFile
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import async_sessionmaker

from config import settings
from db.models import KnowledgeBaseDocument
from db.session import DatabaseSession, engine
from models.knowledge_base_document import (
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
from utils.supabase import SupabaseUser

"""A `knowledge-base-document` is a file that is stored in the Knowledge Base - synced S3 and PostgresQL database."""

router = APIRouter(prefix="/knowledge-base-document", tags=["knowledge-base-document"], redirect_slashes=False)


logger = logging.getLogger(__name__)


async def ingest_document_job(file_copy: UploadFile, s3_key: str):
    """Background job for ingesting/re-ingesting a document (when document is saved in Editor)."""
    session_maker = async_sessionmaker(engine, expire_on_commit=False)
    async with session_maker() as session:
        try:
            knowledge_base_service = KnowledgeBaseService()
            await knowledge_base_service.ingest_document(session, file_copy, s3_key)
            logger.info(f"Background ingestion job for {s3_key} completed successfully.")
        except Exception as e:
            logger.error(f"Background ingestion job for {s3_key} failed: {e}", exc_info=True)


@router.post("/", response_model=UploadKnowledgeBaseResponse)
async def upload_knowledge_base_file(
    current_user: SupabaseUser,
    session: DatabaseSession,
    request: Request,
    path: str = Form(...),
    file: UploadFile = File(...),
):
    """Upload a file to S3 and ingest into the database atomically (if either fails, the other is rolled back)."""
    if not S3Folder.validate_extension(file.filename, S3Folder.KNOWLEDGE_BASE_UPLOADS):
        allowed = S3Folder.get_extensions(S3Folder.KNOWLEDGE_BASE_UPLOADS)
        raise HTTPException(status_code=400, detail=f"Invalid file extension. Allowed: {', '.join(allowed)}.")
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
            s3_client.upload_fileobj(BytesIO(file_content), settings.s3_bucket_name, s3_key)
        except ClientError as e:
            error_code = e.response.get("Error", {}).get("Code", "Unknown")
            if error_code == "NoSuchBucket":
                raise HTTPException(status_code=503, detail="S3 bucket not found")
            elif error_code in ["InvalidAccessKeyId", "SignatureDoesNotMatch"]:
                raise HTTPException(status_code=503, detail="Invalid S3 credentials")
            else:
                raise HTTPException(status_code=500, detail=f"Failed to upload to S3: {str(e)}")

        file_copy = UploadFile(filename=file.filename, file=BytesIO(file_content))
        knowledge_base_service = KnowledgeBaseService(file_extraction=file_extraction_service)

        # if file already exists then push ingestion to background job
        is_old = await knowledge_base_service.get_document(session, s3_key)
        logger.warning(f"{is_old=}")
        if is_old:
            job_id = f"{s3_key}-ingestion"
            if scheduler.get_job(job_id):
                scheduler.remove_job(job_id)
            job = scheduler.add_job(
                ingest_document_job,
                args=(file_copy, s3_key),
                id=job_id,
                next_run_time=datetime.now() + timedelta(minutes=1),
            )
            logger.warning(f"triggered job at {datetime.now()}")
            return {"file_path": s3_key}

        # 2. Only proceed with database ingestion if S3 upload succeeded
        try:
            await knowledge_base_service.ingest_document(session, file_copy, s3_key)
        except Exception as e:
            logger.error(e, exc_info=True)
            # If database ingestion fails, delete the file from S3
            try:
                s3_client.delete_object(Bucket=settings.s3_bucket_name, Key=s3_key)
            except ClientError as s3_error:
                # Log the cleanup failure but raise the original database error
                print(f"Failed to cleanup S3 file after database error: {str(s3_error)}")

            raise HTTPException(
                status_code=500,
                detail=f"Failed to ingest document into database: {str(e)}",
            )

        return {"file_path": s3_key}
    except Exception as e:
        # Handle any other unexpected errors
        logger.error(e, exc_info=True)
        raise HTTPException(status_code=500, detail=f"Unexpected error during upload: {str(e)}")


@router.delete("/{file_path:path}")
async def delete_knowledge_base_file(current_user: SupabaseUser, file_path: str, session: DatabaseSession):
    """Delete a file from S3 and database atomically."""
    try:
        file_path = f"{current_user.id}/{file_path}"
        s3_client = boto3.client(
            "s3",
            aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
            aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
            region_name=settings.AWS_REGION,
            endpoint_url=settings.s3_endpoint,
        )

        # 1. Delete from database first
        knowledge_base_service = KnowledgeBaseService()
        await knowledge_base_service.delete_document(session, file_path)

        # 2. Delete from S3
        try:
            s3_client.delete_object(Bucket=settings.s3_bucket_name, Key=file_path)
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
        default=ListDocumentsSortBy.UPDATED_AT,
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
    """Rename a file in S3 and update the database record. Both keys should be full paths."""
    old_key_with_user = f"{current_user.id}/{request.old_key}"
    new_key_with_user = f"{current_user.id}/{request.new_key}"

    if not request.new_key.split("/")[-1].split(".")[0]:
        raise HTTPException(status_code=400, detail="New key must include a filename.")

    # Validate extensions match
    old_ext = request.old_key.split(".")[-1] if "." in request.old_key else ""
    new_ext = request.new_key.split(".")[-1] if "." in request.new_key else ""
    if old_ext != new_ext:
        raise HTTPException(status_code=400, detail="File extension cannot be changed during rename.")

    s3_client = boto3.client(
        "s3",
        aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
        aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
        region_name=settings.AWS_REGION,
        endpoint_url=settings.s3_endpoint,
    )

    # 1. Check if the new key already exists in S3
    try:
        s3_client.head_object(Bucket=settings.s3_bucket_name, Key=new_key_with_user)
        # If head_object succeeds, the file exists
        raise HTTPException(status_code=409, detail="A file with the new name already exists.")
    except ClientError as e:
        if e.response["Error"]["Code"] != "404":
            logger.error(f"Error checking S3 object existence: {e}", exc_info=True)
            raise HTTPException(status_code=500, detail="Failed to check file existence.")
        pass  # If error is 404, the file does not exist, which is good, continue.

    try:
        async with session.begin():
            # 2. Check if the *old* document exists in the database for this user
            stmt_check = select(KnowledgeBaseDocument).where(
                KnowledgeBaseDocument.file_path == old_key_with_user,
            )
            result_check = await session.execute(stmt_check)
            document = result_check.scalar_one_or_none()

            if not document:
                raise HTTPException(status_code=404, detail="Original document not found in database.")

            # 3. Update the database record
            # The 'file_name' column likely needs updating too. Derive it from the new_key.
            new_filename = request.new_key.split("/")[-1]
            stmt_update = (
                update(KnowledgeBaseDocument)
                .where(KnowledgeBaseDocument.file_path == old_key_with_user)
                .values(file_path=new_key_with_user, file_name=new_filename, updated_at=datetime.now())
            )
            await session.execute(stmt_update)

            # 4. Copy the S3 object
            copy_source = {"Bucket": settings.s3_bucket_name, "Key": old_key_with_user}
            print("copy_source: ", copy_source)
            print("new_key_with_user: ", new_key_with_user)
            print("settings.s3_bucket_name: ", settings.s3_bucket_name)
            s3_client.copy_object(CopySource=copy_source, Bucket=settings.s3_bucket_name, Key=new_key_with_user)

            # 5. Delete the old S3 object
            s3_client.delete_object(Bucket=settings.s3_bucket_name, Key=old_key_with_user)

        # Commit transaction implicitly by exiting 'async with session.begin()'

        return request.new_key

    except ClientError as e:
        logger.error(f"S3 error during rename: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Failed to rename file in S3: {str(e)}")
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Database or unexpected error during rename: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Failed to rename document: {str(e)}")


@router.post("/download")
async def download_document(key: str, current_user: SupabaseUser):
    s3_client = boto3.client(
        "s3",
        aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
        aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
        region_name=settings.AWS_REGION,
        endpoint_url=settings.s3_endpoint,
    )

    file = s3_client.get_object(Bucket=settings.s3_bucket_name, Key=f"{current_user.id}/{key}")
    content = file.get("Body").read()
    content_type = file.get("ContentType", "application/octet-stream")
    return Response(content, media_type=content_type)
