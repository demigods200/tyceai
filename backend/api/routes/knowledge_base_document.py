import io
import logging
import zipfile
from typing import Annotated

import boto3
from botocore.exceptions import ClientError
from fastapi import APIRouter, File, Form, HTTPException, Query, Request, Response, UploadFile

from config import settings
from db.session import DatabaseSession
from models.knowledge_base_document import (
    CreateFolderRequestV2,
    CreateFolderResponseV2,
    DocumentListItemResponseV2,
    DownloadDocumentRequest,
    ListDocumentsResponse,
    ListDocumentsResponseV2,
    ListDocumentsSortBy,
    OrderDirection,
    RenameDocumentRequest,
    RenameDocumentRequestV2,
    RenameDocumentResponseV2,
    SearchKnowledgeBaseRequest,
    SearchKnowledgeBaseResponse,
    UploadKnowledgeBaseResponse,
    UploadKnowledgeBaseResponseV2,
)
from scheduler import scheduler
from services.file_extraction_service import FileExtraction
from services.knowledge_base_service import KnowledgeBaseService
from utils.s3 import bucket, s3
from utils.users import DBUser, SupabaseUser

"""A `knowledge-base-document` is a file that is stored in the Knowledge Base - synced S3 and PostgresQL database."""

router = APIRouter(prefix="/knowledge-base-document", tags=["knowledge-base-document"], redirect_slashes=False)

logger = logging.getLogger(__name__)


@router.post("/", response_model=UploadKnowledgeBaseResponse)
async def upload_knowledge_base_file(
    current_user: DBUser,
    request: Request,
    path: Annotated[str, Form(...)],
    file: Annotated[UploadFile, File(...)],
    force: bool = False,
):
    """Upload a file to S3 and ingest into the database atomically (if either fails, the other is rolled back)."""
    file_extraction_service: FileExtraction | None = getattr(request.app.state, "file_extraction", None)
    if not file_extraction_service:
        logger.error("FileExtraction service not found in app state during upload.")

    kb_service = KnowledgeBaseService(file_extraction=file_extraction_service)
    try:
        file_path = await kb_service.upload_and_ingest_document(current_user.id, force, path, file)
        return {"file_path": file_path}
    except Exception as e:
        logger.error(f"Unexpected error: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Unexpected error during upload")


@router.post("/v2", response_model=UploadKnowledgeBaseResponseV2)
async def upload_knowledge_base_file_v2(
    current_user: DBUser,
    request: Request,
    path: Annotated[str, Form(...)],
    file: Annotated[UploadFile, File(...)],
    document_id: Annotated[str | None, Form()] = None,
):
    """Upload a file to S3 and ingest into the database atomically (if either fails, the other is rolled back)."""
    file_extraction_service: FileExtraction | None = getattr(request.app.state, "file_extraction", None)
    if not file_extraction_service:
        logger.error("FileExtraction service not found in app state during upload.")
    logger.info(f"Uploading file to S3 and ingesting into the database: {path}")

    kb_service = KnowledgeBaseService(file_extraction=file_extraction_service)
    try:
        document_id, virtual_path = await kb_service.upload_and_ingest_document_new(
            document_id=document_id,
            user_id=current_user.id,
            folder_path=path,
            file=file,
        )
        return {"document_id": document_id, "file_path": virtual_path}
    except Exception as e:
        logger.error(f"Unexpected error: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Unexpected error during upload")


@router.delete("/v2/{document_id}")
async def delete_knowledge_base_file_v2(current_user: DBUser, document_id: str, session: DatabaseSession):
    """Delete a file from S3 and database atomically (v2 - uses new tables with document_id)."""
    try:
        # 1. Delete from database first (but don't commit yet) and get S3 keys to delete
        knowledge_base_service = KnowledgeBaseService()
        s3_keys_to_delete = await knowledge_base_service.delete_document_v2(session, current_user.id, document_id)

        # 2. Delete scheduled jobs if they exist
        for s3_key in s3_keys_to_delete:
            job_id = f"{s3_key}-ingestion"
            if scheduler.get_job(job_id):
                scheduler.pause_job(job_id)
                scheduler.remove_job(job_id)

        # 3. Delete from S3
        try:
            for s3_key in s3_keys_to_delete:
                if s3_key.endswith("/"):  # is folder
                    # Delete all the files in the folder because you can't delete folder
                    _ = bucket.objects.filter(Prefix=s3_key).delete()
                else:
                    _ = s3.Object(bucket_name=bucket.name, key=s3_key).delete()

            # 4. If S3 deletion succeeds, commit the database transaction
            await session.commit()
        except ClientError as e:
            # If S3 deletion fails, rollback the database transaction
            await session.rollback()
            raise HTTPException(
                status_code=500,
                detail=f"Failed to delete from S3, database operation rolled back: {str(e)}",
            )

        return Response(status_code=204)
    except HTTPException:
        raise
    except Exception as e:
        # Ensure rollback on any other error
        try:
            await session.rollback()
        except Exception:
            logger.error(f"Failed to rollback database transaction: {str(e)}", exc_info=True)
        logger.error(f"Error deleting document: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Failed to delete document: {str(e)}")


@router.delete("/{file_path:path}")
async def delete_knowledge_base_file(current_user: DBUser, file_path: str, is_folder: bool, session: DatabaseSession):
    """Delete a file from S3 and database atomically."""
    try:
        s3_key = f"{current_user.id}/{file_path}"
        s3_client = boto3.resource(
            "s3",
            aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
            aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
            region_name=settings.AWS_REGION,
            endpoint_url=settings.s3_endpoint,
        )

        # 1. Delete from database first (but don't commit yet)
        knowledge_base_service = KnowledgeBaseService()
        await knowledge_base_service.delete_document(session, s3_key, is_folder)

        # 2. Delete scheduled job if exists
        job_id = f"{s3_key}-ingestion"
        if scheduler.get_job(job_id):
            scheduler.pause_job(job_id)
            scheduler.remove_job(job_id)

        # 3. Delete from S3
        try:
            if is_folder:
                # Delete all the files in the folder because you can't delete folder
                bucket = s3_client.Bucket(settings.s3_bucket_name)
                _ = bucket.objects.filter(Prefix=s3_key).delete()
            else:
                _ = s3_client.Object(bucket_name=settings.s3_bucket_name, key=s3_key).delete()

            # 4. If S3 deletion succeeds, commit the database transaction
            await session.commit()
        except ClientError as e:
            # If S3 deletion fails, rollback the database transaction
            await session.rollback()
            raise HTTPException(
                status_code=500,
                detail=f"Failed to delete from S3, database operation rolled back: {str(e)}",
            )

        return Response(status_code=204)
    except HTTPException:
        raise
    except Exception as e:
        # Ensure rollback on any other error
        try:
            await session.rollback()
        except Exception:
            logger.error(f"Failed to rollback database transaction: {str(e)}", exc_info=True)
        logger.error(f"Error deleting document: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Failed to delete document: {str(e)}")


@router.post("/v2/folder", response_model=CreateFolderResponseV2)
async def create_folder_v2(
    request: CreateFolderRequestV2,
    current_user: DBUser,
):
    """Create a folder in the knowledge base using v2 tables.
    TODO: add recursive option to create parent folders if they don't exist."""
    try:
        knowledge_base_service = KnowledgeBaseService()
        folder_id, virtual_path = await knowledge_base_service.create_folder_v2(
            user_id=current_user.id,
            path=request.path,
        )

        return CreateFolderResponseV2(folder_id=folder_id, virtual_path=virtual_path)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Unexpected error in create folder endpoint: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="An unexpected error occurred during folder creation.")


@router.get("/list", response_model=ListDocumentsResponse)
async def list_documents_endpoint(
    current_user: DBUser,
    session: DatabaseSession,
    sort_by: Annotated[
        ListDocumentsSortBy,
        Query(description="Field to sort documents by."),
    ] = ListDocumentsSortBy.LAST_OPENED_AT,
    order: Annotated[OrderDirection, Query(description="Sort direction (asc or desc).")] = OrderDirection.DESC,
    limit: Annotated[
        int | None,
        Query(ge=1, le=1000, description="Maximum number of documents to return."),
    ] = 100,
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


@router.get("/list-v2", response_model=ListDocumentsResponseV2)
async def list_documents_endpoint_v2(
    current_user: DBUser,
    session: DatabaseSession,
    sort_by: Annotated[
        ListDocumentsSortBy,
        Query(description="Field to sort documents by."),
    ] = ListDocumentsSortBy.LAST_OPENED_AT,
    order: Annotated[OrderDirection, Query(description="Sort direction (asc or desc).")] = OrderDirection.DESC,
    limit: Annotated[
        int | None,
        Query(ge=1, le=1000, description="Maximum number of documents to return."),
    ] = 100,
    include_folders: Annotated[
        bool,
        Query(description="Whether to include folders in the results."),
    ] = True,
    include_pending: Annotated[
        bool,
        Query(description="Whether to include documents that are still being ingested."),
    ] = True,
):
    """Lists documents for the current user with optional sorting, ordering, and limiting using v2 tables."""
    knowledge_base_service = KnowledgeBaseService()
    try:
        documents = await knowledge_base_service.list_documents_v2(
            user_id=current_user.id,
            session=session,
            sort_by=sort_by,
            order=order,
            limit=limit,
            include_folders=include_folders,
            include_pending=include_pending,
        )

        return ListDocumentsResponseV2(documents=documents)
    except Exception as e:
        logger.error(f"Error listing documents v2: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to list documents")


@router.post("/search", response_model=SearchKnowledgeBaseResponse)
async def search_documents(
    request: SearchKnowledgeBaseRequest,
    current_user: SupabaseUser,
    session: DatabaseSession,
):
    knowledge_base_service = KnowledgeBaseService()
    try:
        return await knowledge_base_service.search_documents(current_user.id, session, request)
    except Exception as e:
        print(f"Error searching documents: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to search documents: {str(e)}")


@router.post("/rename", response_model=str)
async def rename_knowledge_base_file(
    request: RenameDocumentRequest,
    current_user: DBUser,
    session: DatabaseSession,
):
    """
    Renames a knowledge base document file or folder in S3 and updates the database record(s).
    """
    knowledge_base_service = KnowledgeBaseService()
    try:
        await knowledge_base_service.rename_document(
            session=session,
            user_id=str(current_user.id),
            old_key=request.old_key,
            new_key=request.new_key,
            is_folder=request.is_folder,
        )
        return request.new_key
    except HTTPException as http_exc:
        # Re-raise HTTPExceptions raised by the service
        raise http_exc
    except Exception as e:
        logger.error(f"Unexpected error in rename endpoint: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="An unexpected error occurred during file renaming.")


@router.post("/rename-v2", response_model=RenameDocumentResponseV2)
async def rename_knowledge_base_file_v2(
    request: RenameDocumentRequestV2,
    current_user: DBUser,
    session: DatabaseSession,
):
    """
    Renames a knowledge base document file (including extension) or folder in S3 and updates the database record(s) using v2 tables.
    """
    knowledge_base_service = KnowledgeBaseService()
    try:
        await knowledge_base_service.rename_document_v2(
            session=session,
            user_id=current_user.id,
            document_id=request.document_id,
            new_virtual_path=request.new_virtual_path,
        )
        return RenameDocumentResponseV2(document_id=request.document_id, new_virtual_path=request.new_virtual_path)
    except HTTPException as http_exc:
        # Re-raise HTTPExceptions raised by the service
        raise http_exc
    except Exception as e:
        logger.error(f"Unexpected error in rename v2 endpoint: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="An unexpected error occurred during file renaming.")


@router.post("/download")
async def download_document(request_body: DownloadDocumentRequest, current_user: DBUser):
    file_paths = request_body.keys

    if not file_paths:
        return Response()

    s3_client = boto3.client(
        "s3",
        aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
        aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
        region_name=settings.AWS_REGION,
        endpoint_url=settings.s3_endpoint,
    )

    if len(file_paths) == 1:
        file_path = file_paths[0]
        s3_key = f"{current_user.id}/{file_path}"
        file = s3_client.get_object(Bucket=settings.s3_bucket_name, Key=s3_key)
        content = file.get("Body").read()
        content_type = file.get("ContentType", "application/octet-stream")
        return Response(content, media_type=content_type)

    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, mode="w") as archive:
        for file_path in file_paths:
            s3_key = f"{current_user.id}/{file_path}"
            file = s3_client.get_object(Bucket=settings.s3_bucket_name, Key=s3_key)
            content = file.get("Body").read()
            filename = file_path.split("/")[-1]
            archive.writestr(filename, content)

    return Response(
        buffer.getvalue(),
        headers={"Content-Disposition": "attachment; filename=download.zip"},
        media_type="application/zip",
    )
