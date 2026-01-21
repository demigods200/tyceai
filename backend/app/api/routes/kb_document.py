import logging
import mimetypes
from datetime import datetime
from io import BytesIO
from pathlib import Path
from typing import Annotated

import boto3
from botocore.exceptions import ClientError
from fastapi import APIRouter, HTTPException, Query, Response, UploadFile, status
from mypy_boto3_s3.type_defs import GetObjectRequestRequestTypeDef

from app.config import settings
from app.db.models import DriveType
from app.db.session import DatabaseSession, get_db_session
from app.models.knowledge_base_document import (
    BulkDocumentOperationRequest,
    CopyDocumentRequest,
    CreateBulkFolderRequest,
    CreateBulkFolderResponse,
    CreateDocumentFromS3Request,
    CreateFolderRequest,
    CreateFolderResponse,
    DownloadDocumentRequest,
    FailedPath,
    ListByPathResponse,
    ListDocumentsResponse,
    ListDocumentsSortBy,
    OrderDirection,
    PresignedUploadRequest,
    PresignedUploadResponse,
    RenameDocumentRequest,
    RenameDocumentResponse,
    SearchKnowledgeBaseRequest,
    SearchKnowledgeBaseResponse,
)
from app.models.s3 import Document, S3Folder
from app.services.knowledge_base_service import KnowledgeBaseService
from app.utils.email import extract_domain, validate_team_drive_access
from app.utils.s3 import bucket
from app.utils.users import DBUser

router = APIRouter(prefix="/kb-document", tags=["kb-document"], redirect_slashes=False)

logger = logging.getLogger(__name__)


def validate_documents_path(path: str, allowed_parent_folder: str | None = None) -> str:
    """
    Validate and normalize a knowledge base path.

    This function ensures that:
    1. The path is within the allowed parent folder (documents or shared-drives)
    2. No path traversal attacks (../, /)
    3. Proper path normalization
    """
    if not path:
        logger.error(f"Path is empty!")
        return S3Folder.DOCUMENTS.value

    # Check for absolute paths (security risk)
    if path.startswith("/"):
        raise HTTPException(
            status_code=400,
            detail="Absolute paths are not allowed. Use relative paths within the documents or shared-drives folder.",
        )

    # Normalize the path
    try:
        normalized_path = Path(path)
        path_str = str(normalized_path)
    except (ValueError, OSError) as e:
        raise HTTPException(status_code=400, detail=f"Invalid path format: {str(e)}")

    # Check for path traversal attempts
    if ".." in normalized_path.parts:
        raise HTTPException(
            status_code=400, detail="Path traversal attempts (..) are not allowed for security reasons."
        )

    # Enforce maximum depth of 20 levels under the allowed parent folder
    try:
        parts = Path(path_str).parts
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid path format: {str(e)}")

    if len(parts) > 20:
        raise HTTPException(status_code=400, detail="Path depth exceeds maximum of 20 levels")

    # Determine allowed parent folder if not specified
    if allowed_parent_folder is None:
        if path_str.startswith(S3Folder.SHARED_DRIVES):
            allowed_parent_folder = S3Folder.SHARED_DRIVES.value
        else:
            allowed_parent_folder = S3Folder.DOCUMENTS.value

    # Ensure path is within the allowed parent folder
    if not path_str.startswith(allowed_parent_folder):
        if path_str == "." or not path_str:
            return allowed_parent_folder
        raise HTTPException(status_code=400, detail=f"Path must be within the allowable folders!")

    return path_str


@router.post("/presigned-upload", response_model=PresignedUploadResponse)
async def generate_presigned_upload_url(request: PresignedUploadRequest, current_user: DBUser):
    # Determine allowed parent folder based on path or destination
    if request.destination == "attachments":
        allowed_parent_folder = S3Folder.ATTACHMENTS.value
    elif request.path.startswith(S3Folder.SHARED_DRIVES):
        allowed_parent_folder = S3Folder.SHARED_DRIVES.value
        validate_team_drive_access(current_user.email, request.path)
    else:
        allowed_parent_folder = S3Folder.DOCUMENTS.value

    if not S3Folder.validate_extension(request.filename, allowed_parent_folder):
        raise HTTPException(status_code=415, detail="Unsupported file format")
    validate_documents_path(request.path, allowed_parent_folder=allowed_parent_folder)

    kb_service = KnowledgeBaseService()
    document_id, presigned_url = await kb_service.generate_presigned_upload_url(
        document_id=request.document_id,
        filename=request.filename,
        content_type=request.content_type,
    )

    return PresignedUploadResponse(
        document_id=document_id,
        upload_url=presigned_url,
        expires_in=3600,
    )


@router.post("/create-from-s3")
async def create_document_from_s3(
    request: CreateDocumentFromS3Request,
    current_user: DBUser,
    session: DatabaseSession,
):
    """Create a database entry for a file that was uploaded directly to S3."""
    # Determine allowed parent folder based on path or destination
    if request.destination == "attachments":
        allowed_parent_folder = S3Folder.ATTACHMENTS.value
    elif request.path.startswith(S3Folder.SHARED_DRIVES):
        allowed_parent_folder = S3Folder.SHARED_DRIVES.value
        validate_team_drive_access(current_user.email, request.path)
    else:
        allowed_parent_folder = S3Folder.DOCUMENTS.value

    if not S3Folder.validate_extension(request.filename, allowed_parent_folder):
        raise HTTPException(status_code=415, detail="Unsupported file format")
    validated_path = validate_documents_path(request.path, allowed_parent_folder=allowed_parent_folder)
    kb_service = KnowledgeBaseService()
    try:
        document = await kb_service.create_document_from_s3(
            user_id=current_user.id,
            document_id=request.document_id,
            virtual_path=f"{validated_path.rstrip('/')}/{request.filename}",
            user_email=current_user.email,
        )
        return await get_document(str(document.id), current_user, session)
    except HTTPException as e:
        await session.rollback()
        logger.error(f"Error creating document from S3: {str(e)}")
        raise e
    except Exception as e:
        await session.rollback()
        logger.error(f"Error creating document from S3: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Failed to create document: {str(e)}")


@router.post("/folder", response_model=CreateFolderResponse)
async def create_folder(
    request: CreateFolderRequest,
    current_user: DBUser,
):
    """Create a folder in the knowledge base.
    If recursive=True, creates all parent folders if they don't exist."""
    validated_path = validate_documents_path(request.path)
    validate_team_drive_access(current_user.email, validated_path)

    knowledge_base_service = KnowledgeBaseService()
    folder_id, virtual_path = await knowledge_base_service.create_folder(
        user_id=current_user.id,
        path=validated_path,
        recursive=request.recursive,
        user_email=current_user.email,
    )

    return CreateFolderResponse(folder_id=folder_id, virtual_path=virtual_path)


@router.post("/bulk-folders", response_model=CreateBulkFolderResponse)
async def create_bulk_folder(
    request: CreateBulkFolderRequest,
    current_user: DBUser,
):
    normalized_paths: list[str] = []
    failed_paths: list[FailedPath] = []

    # Validate and normalize each requested path
    for raw_path in request.paths:
        try:
            normalized_path = validate_documents_path(raw_path)
            validate_team_drive_access(current_user.email, normalized_path)
            normalized_paths.append(normalized_path)
        except HTTPException as e:
            if e.status_code == 403:
                # Security violations should fail the entire request
                raise e
            if e.status_code == 400:
                failed_paths.append(FailedPath(path=raw_path, reason=str(e.detail)))
                continue
            raise e

    knowledge_base_service = KnowledgeBaseService()
    try:
        service_result = await knowledge_base_service.create_bulk_folders(
            user_id=current_user.id,
            folders=normalized_paths,
            user_email=current_user.email,
        )
    except Exception as e:
        logger.error(f"Error creating bulk folder: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Failed to create bulk folder: {str(e)}")

    return CreateBulkFolderResponse(paths=[row.virtual_path for row in service_result], failed_paths=failed_paths)


@router.post("/{document_id}/copy")
async def copy_document(current_user: DBUser, document_id: str, request: CopyDocumentRequest | None = None):
    # Makes a copy in the same folder
    knowledge_base_service = KnowledgeBaseService()
    async with get_db_session() as session:
        kb_document = await knowledge_base_service.get_document_by_id(
            current_user.id, session, document_id, current_user.email
        )
        if not kb_document:
            raise HTTPException(status_code=404, detail="Document not found")
        if kb_document.is_folder:
            raise HTTPException(status_code=400, detail="Duplicate a folder is not supported yet")
        document_content, _, _ = await knowledge_base_service.download_documents(
            current_user.id, session, [document_id], current_user.email
        )

        file_path = Path(kb_document.virtual_path)
        parent = file_path.parent

    validate_team_drive_access(current_user.email, str(parent))

    file = UploadFile(
        filename=request.new_name,
        file=BytesIO(document_content),
    )

    return await knowledge_base_service.upload_and_ingest_document(
        document_id=None,
        user_id=current_user.id,
        folder_path=str(parent) + "/",
        file=file,
        create_folders=False,
        user_email=current_user.email,
    )


@router.delete("/{document_id}")
async def delete_knowledge_base_file(current_user: DBUser, document_id: str, session: DatabaseSession):
    """Delete a file from S3 and database atomically."""
    try:
        # 1. Delete from database first (but don't commit yet) and get S3 keys to delete
        knowledge_base_service = KnowledgeBaseService()
        s3_keys_to_delete = await knowledge_base_service.delete_document(
            session, current_user.id, [document_id], current_user.email
        )

        # 3. Delete from S3
        try:
            if s3_keys_to_delete:
                bucket.delete_objects(Delete={"Objects": [{"Key": key} for key in s3_keys_to_delete]})
            # 4. If S3 deletion succeeds, commit the database transaction
            await session.commit()
        except ClientError as e:
            # If S3 deletion fails, rollback the database transaction
            await session.rollback()
            raise HTTPException(
                status_code=500,
                detail=f"Failed to delete from S3, database operation rolled back: {str(e)}",
            )

        return Response(status_code=status.HTTP_204_NO_CONTENT)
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


@router.post("/bulk")
async def bulk_operation(payload: BulkDocumentOperationRequest, session: DatabaseSession, current_user: DBUser):
    knowledge_base_service = KnowledgeBaseService()

    if payload.operation == "delete":
        s3_keys_to_delete = await knowledge_base_service.delete_document(
            session, current_user.id, payload.document_ids, current_user.email
        )
        if s3_keys_to_delete:
            bucket.delete_objects(Delete={"Objects": [{"Key": key} for key in s3_keys_to_delete]})
        await session.commit()

    return Response(status_code=status.HTTP_202_ACCEPTED)


@router.get("/list", response_model=ListDocumentsResponse)
async def list_documents(
    current_user: DBUser,
    session: DatabaseSession,
    sort_by: Annotated[
        ListDocumentsSortBy | None,
        Query(description="Field to sort documents by."),
    ] = None,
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
    path: Annotated[str | None, Query(description="The folder path to list")] = None,
    query: Annotated[str | None, Query(description="Search query")] = None,
    depth: Annotated[int | None, Query(description="Max traversal depth. 0 = full tree")] = 1,
    cursor: Annotated[
        str | None,
        Query(
            description="Cursor for pagination. For datetime-based sorts (updated_at, created_at, etc.), use ISO 8601 datetime string. For FILE_NAME sort, use the virtual_path string of the last item from previous page."
        ),
    ] = None,
    drive_type: Annotated[
        str | None,
        Query(description="Filter by drive type: 'personal' or 'team'"),
    ] = "personal",  # since for now all drives are personal
):
    if path:
        # Determine allowed parent folder based on path
        allowed_parent = (
            S3Folder.SHARED_DRIVES.value if path.startswith(S3Folder.SHARED_DRIVES) else S3Folder.DOCUMENTS.value
        )
        path = validate_documents_path(path, allowed_parent_folder=allowed_parent)

    """Lists documents for the current user with optional sorting, ordering, and limiting."""
    knowledge_base_service = KnowledgeBaseService()

    # Parse drive_type
    drive_type_enum = None
    if drive_type:
        try:
            drive_type_enum = DriveType(drive_type)
        except ValueError:
            raise HTTPException(
                status_code=400, detail=f"Invalid drive_type: {drive_type}. Must be 'personal' or 'shared'"
            )

    # Extract user domain
    user_domain = extract_domain(current_user.email) if current_user.email else None

    # Default to most recent first (updated_at DESC) if no sort_by specified
    if sort_by is None:
        sort_by = ListDocumentsSortBy.UPDATED_AT

    documents, has_more = await knowledge_base_service.list_documents(
        user_id=current_user.id,
        session=session,
        sort_by=sort_by,
        order=order,
        limit=limit,
        include_folders=include_folders,
        include_pending=include_pending,
        query=query,
        drive_type=drive_type_enum,
        user_domain=user_domain,
        user_email=current_user.email,
        path=path,
        depth=depth,
        cursor=cursor,
    )

    return ListDocumentsResponse(documents=documents, has_more=has_more)


@router.get("/list-by-path", response_model=ListByPathResponse)
async def list_by_path(
    current_user: DBUser,
    session: DatabaseSession,
    path: Annotated[str, Query(description="The folder path to list")],
    include_folders: Annotated[bool, Query(description="Whether to include folders")] = True,
    depth: Annotated[int, Query(description="Max traversal depth. 0 = full tree")] = 1,
):
    """List files and folders in the specified path from the knowledge base (non-recursive)."""
    validated_path = validate_documents_path(path)

    knowledge_base_service = KnowledgeBaseService()
    documents = await knowledge_base_service.list_by_path(
        user_id=current_user.id,
        session=session,
        path=validated_path,
        include_folders=include_folders,
        depth=depth,
        user_email=current_user.email,
    )

    return ListByPathResponse(documents=documents)


@router.post("/rename", response_model=RenameDocumentResponse)
async def rename_knowledge_base_document_or_folder(
    request: RenameDocumentRequest,
    current_user: DBUser,
    session: DatabaseSession,
):
    """
    Renames a knowledge base document file (including extension) or folder by updating the database record(s).
    """
    validated_new_path = validate_documents_path(request.new_virtual_path)
    validate_team_drive_access(current_user.email, validated_new_path)

    knowledge_base_service = KnowledgeBaseService()
    await knowledge_base_service.rename_document_or_folder(
        session=session,
        user_id=current_user.id,
        document_id=request.document_id,
        new_virtual_path=validated_new_path,
        user_email=current_user.email,
    )
    return RenameDocumentResponse(document_id=request.document_id, new_virtual_path=validated_new_path)


@router.post("/download")
async def download_document(
    request_body: DownloadDocumentRequest,
    current_user: DBUser,
    session: DatabaseSession,
):
    """Download one or more documents by their IDs. Returns a single file or a ZIP archive."""
    document_ids = request_body.document_ids

    if not document_ids:
        return Response()

    knowledge_base_service = KnowledgeBaseService()
    file_content, content_type, filename = await knowledge_base_service.download_documents(
        user_id=current_user.id,
        session=session,
        document_ids=document_ids,
        user_email=current_user.email,
    )

    headers = {"Content-Disposition": f"attachment; filename={filename}"}
    return Response(
        file_content,
        media_type=content_type,
        headers=headers,
    )


@router.get("/{document_id}/metadata")
async def get_document_metadata(
    document_id: str,
    current_user: DBUser,
    session: DatabaseSession,
):
    knowledge_base_service = KnowledgeBaseService()
    document = await knowledge_base_service.get_document_by_id(
        user_id=current_user.id,
        session=session,
        document_id=document_id,
        user_email=current_user.email,
    )

    if not document:
        raise HTTPException(status_code=404, detail="Document not found")

    return {
        "id": str(document.id),
        "virtual_path": document.virtual_path,
        "is_folder": document.is_folder,
        "created_at": document.created_at.isoformat() if document.created_at else None,
        "updated_at": document.updated_at.isoformat() if document.updated_at else None,
    }


@router.get("/{document_id}")
async def get_document(
    document_id: str,
    current_user: DBUser,
    session: DatabaseSession,
):
    knowledge_base_service = KnowledgeBaseService()
    document = await knowledge_base_service.get_document_by_id(
        user_id=current_user.id,
        session=session,
        document_id=document_id,
        user_email=current_user.email,
    )

    if not document:
        raise HTTPException(status_code=404, detail="Document not found")

    content_type, _ = mimetypes.guess_type(document.virtual_path)
    params: GetObjectRequestRequestTypeDef = {
        "Bucket": bucket.name,
        "Key": document.s3_key,
    }
    if content_type:
        params["ResponseContentType"] = content_type

    url = bucket.meta.client.generate_presigned_url(
        "get_object",
        Params=params,
        ExpiresIn=300,  # URL expires in 5 minutes
    )

    await knowledge_base_service.update_last_opened(
        user_id=current_user.id,
        session=session,
        document_id=document_id,
        user_email=current_user.email,
    )

    return Document(
        id=document.id,
        key=document.s3_key,
        url=url,
        virtual_path=document.virtual_path,
        is_folder=document.is_folder,
        created_at=document.created_at,
        updated_at=document.updated_at,
    )


@router.post("/{document_id}/retry-ingestion")
async def retry_document_ingestion(
    document_id: str,
    current_user: DBUser,
    session: DatabaseSession,
):
    """Retry ingestion for a failed document."""
    try:
        knowledge_base_service = KnowledgeBaseService()
        await knowledge_base_service.retry_ingestion(
            session=session,
            user_id=current_user.id,
            document_id=document_id,
            user_email=current_user.email,
        )
        return Response(status_code=status.HTTP_202_ACCEPTED)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error retrying ingestion: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Failed to retry ingestion: {str(e)}")


@router.get("/{document_id}/download-url")
async def get_document_download_url(
    document_id: str,
    current_user: DBUser,
    session: DatabaseSession,
    view: bool = True,  # false for download
):
    """Get a presigned URL to download document content directly from S3."""
    knowledge_base_service = KnowledgeBaseService()
    try:
        # Get document metadata and validate access
        document = await knowledge_base_service.get_document_by_id(
            user_id=current_user.id,
            session=session,
            document_id=document_id,
        )

        if not document:
            raise HTTPException(status_code=404, detail="Document not found")

        if document.is_folder:
            raise HTTPException(status_code=400, detail="Cannot get content URL for a folder")

        if not document.s3_key:
            raise HTTPException(status_code=400, detail="Document has no associated S3 file")

        # need to use a boto3.client instead of bucket because it didn't support CORS properly
        s3_client = boto3.client(
            "s3",
            aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
            aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
            region_name=settings.AWS_REGION,
            endpoint_url=settings.s3_endpoint,
        )

        params = {
            "Bucket": settings.s3_bucket_name,
            "Key": document.s3_key,
        }

        # Only add Content-Disposition for downloads, not for viewing
        if not view:
            filename = Path(document.virtual_path).name
            params["ResponseContentDisposition"] = f'attachment; filename="{filename}"'

        content_type, _ = mimetypes.guess_type(document.virtual_path)
        if content_type:
            params["ResponseContentType"] = content_type

        url = s3_client.generate_presigned_url(
            "get_object",
            Params=params,
            ExpiresIn=300,  # URL expires in 5 minutes
        )

        if view:
            await knowledge_base_service.update_last_opened(
                user_id=current_user.id,
                session=session,
                document_id=document_id,
            )

        return {"url": url}

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting document download URL: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Failed to get document download URL: {str(e)}")
