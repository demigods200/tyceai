import logging
import mimetypes
from datetime import datetime

import boto3
from botocore.exceptions import ClientError
from fastapi import APIRouter, Body, HTTPException, status
from mypy_boto3_s3.type_defs import ListObjectsV2RequestRequestTypeDef
from sqlalchemy import select, update

from config import settings
from db.models import KnowledgeBaseDocument
from db.session import DatabaseSession
from models.s3 import CopyFileRequest, CreateFolderRequest, PresignedUrlRequest, S3Folder
from utils.files import TyceFile
from utils.supabase import SupabaseUser

router = APIRouter(prefix="/s3", tags=["s3"], redirect_slashes=False)

logger = logging.getLogger()


@router.get("/list")
async def list_s3_objects(
    folder: str,
    current_user: SupabaseUser,
    session: DatabaseSession,
    include_folders: bool = False,
    recursive: bool = False,
):
    """
    List objects in an S3 folder

    Args:
        folder: The S3 folder enum value (e.g., TEMPLATES, DOCUMENTS)
        include_folders: Whether to include folder objects in the response
        recursive: Whether to list objects in subfolders
    """
    try:
        s3 = boto3.client(
            "s3",
            aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
            aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
            region_name=settings.AWS_REGION,
            endpoint_url=settings.s3_endpoint,
        )

        prefix = f"{current_user.id}/{folder}/"
        query = select(KnowledgeBaseDocument).where(KnowledgeBaseDocument.file_path.startswith(prefix))
        result = await session.scalars(query)
        ingested_docs = result.all()
        doc_map = {doc.file_path for doc in ingested_docs}

        # If not recursive, we need to simulate folder-like behavior
        kwargs: ListObjectsV2RequestRequestTypeDef = {"Bucket": settings.s3_bucket_name, "Prefix": prefix}

        if not recursive:
            kwargs["Delimiter"] = "/"

        response = s3.list_objects_v2(**kwargs)

        objects = []

        # Handle regular objects
        if "Contents" in response:
            for item in response["Contents"]:
                # Skip the root folder
                if item["Key"] == prefix:
                    continue

                is_folder = item["Key"].endswith("/")
                if not is_folder or include_folders:
                    objects.append(
                        {
                            "name": item["Key"].split("/")[-1],
                            "path": "/".join(item["Key"].split("/")[1:]),
                            "uploadDate": item["LastModified"].isoformat(),
                            "size": item["Size"],
                            "isFolder": is_folder,
                            "isIngested": item["Key"] in doc_map,
                        }
                    )

        # Handle prefixes (folders) when using delimiter
        if not recursive and "CommonPrefixes" in response:
            for prefix in response["CommonPrefixes"]:
                folder_name = prefix["Prefix"].split("/")[-2]  # -2 because -1 would be empty due to trailing slash
                objects.append(
                    {
                        "name": folder_name,
                        "path": "/".join(prefix["Prefix"].split("/")[1:]),
                        "uploadDate": None,  # Folders don't have upload dates
                        "size": 0,
                        "isFolder": True,
                        "isIngested": None,
                    }
                )

        return objects

    except ClientError as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/")
async def create_folder(request: CreateFolderRequest, current_user: SupabaseUser):
    s3 = boto3.client(
        "s3",
        aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
        aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
        region_name=settings.AWS_REGION,
        endpoint_url=settings.s3_endpoint,
    )
    object = s3.put_object(Bucket=settings.s3_bucket_name, Key=f"{current_user.id}/{request.name}/")
    return object


@router.get("/file-tree")
async def get_file_tree(current_user: SupabaseUser):
    s3_client = boto3.client(
        "s3",
        aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
        aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
        region_name=settings.AWS_REGION,
        endpoint_url=settings.s3_endpoint,
    )

    # List all objects in the bucket
    response = s3_client.list_objects_v2(Bucket=settings.s3_bucket_name, Prefix=current_user.id)

    # Create a folder tree structure
    folder_tree = {}

    if "Contents" in response:
        for item in response["Contents"]:
            key = item.get("Key", "")

            # Only process folders (objects that end with '/' or have '/' in their path)
            if key.endswith("/") or "/" in key:
                path_parts = key.split("/")[1:]

                # Skip empty parts
                path_parts = [part for part in path_parts if part]

                # Build the folder tree
                current = folder_tree
                current_path = ""
                for i, part in enumerate(path_parts):
                    # If this is the last part and the key doesn't end with '/', it's a file
                    if i == len(path_parts) - 1 and not key.endswith("/"):
                        continue

                    # Update the current path
                    if current_path:
                        current_path += f"/{part}"
                    else:
                        current_path = part

                    # Create the folder node if it doesn't exist
                    if part not in current:
                        current[part] = {"path": current_path}
                    # Ensure path is always set even for existing folders
                    elif isinstance(current, dict):
                        if part in current and isinstance(current[part], dict):
                            current[part]["path"] = current_path

                    current = current[part]
    return folder_tree


@router.post("/get-upload-url")
async def get_upload_url(request: PresignedUrlRequest, current_user: SupabaseUser):
    """Generate presigned URLs for uploading files to S3"""
    try:
        s3_client = boto3.client(
            "s3",
            aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
            aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
            region_name=settings.AWS_REGION,
            endpoint_url=settings.s3_endpoint_for_frontend,
        )

        try:
            s3_key = request.file_path
            presigned_url = s3_client.generate_presigned_url(
                "put_object",
                Params={
                    "Bucket": settings.s3_bucket_name,
                    "Key": f"{current_user.id}/{s3_key}",
                    "ContentType": request.content_type,
                },
                ExpiresIn=600,  # seconds
            )
            return {"file_path": request.file_path, "presigned_url": presigned_url}
        except ClientError as e:
            error_code = e.response.get("Error", {}).get("Code", "Unknown")
            if error_code in ["InvalidAccessKeyId", "SignatureDoesNotMatch"]:
                raise HTTPException(status_code=401, detail="Invalid AWS credentials")
            elif error_code == "NoSuchBucket":
                raise HTTPException(status_code=503, detail="S3 bucket not found")
            else:
                raise HTTPException(status_code=500, detail=f"AWS error: {str(e)}")

    except ValueError as e:
        raise HTTPException(status_code=400, detail=f"Invalid request data: {str(e)}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"An unexpected error occurred: {str(e)}")


@router.get("/get-download-url")
async def get_download_url(key: str, current_user: SupabaseUser, session: DatabaseSession, view: bool = False):
    """Generate presigned URL for downloading or viewing a file from S3"""
    try:
        key = f"{current_user.id}/{key}"
        s3_client = boto3.client(
            "s3",
            aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
            aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
            region_name=settings.AWS_REGION,
            endpoint_url=settings.s3_endpoint,
        )

        params = {
            "Bucket": settings.s3_bucket_name,
            "Key": key,
        }

        if key.endswith(TyceFile.Document):
            stmt = (
                update(KnowledgeBaseDocument)
                .values(last_opened_at=datetime.now())
                .where(KnowledgeBaseDocument.file_path == key)
            )
            await session.execute(stmt)

        # Only add Content-Disposition for downloads, not for viewing
        if not view:
            params["ResponseContentDisposition"] = f'attachment; filename="{key.split("/")[-1]}"'

        content_type, _ = mimetypes.guess_type(key)
        if content_type:
            params["ResponseContentType"] = content_type

        url = s3_client.generate_presigned_url(
            "get_object",
            Params=params,
            ExpiresIn=300,  # URL expires in 5 minutes
        )

        return {"url": url}
    except ClientError as e:
        raise HTTPException(status_code=500, detail=f"Failed to generate download URL: {str(e)}")


@router.delete("/delete")
async def delete_object(current_user: SupabaseUser, key: str, is_folder: bool):
    """Delete an S3 object"""
    try:
        key = f"{current_user.id}/{key}"

        if not key:
            raise HTTPException(status_code=400, detail="Key is required")

        s3_client = boto3.resource(
            "s3",
            aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
            aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
            region_name=settings.AWS_REGION,
            endpoint_url=settings.s3_endpoint,
        )

        if is_folder:
            # Delete all the files in the folder because you can't delete folder
            bucket = s3_client.Bucket(settings.s3_bucket_name)
            bucket.objects.filter(Prefix=key).delete()
        else:
            logger.info(f"{key=}")
            s3_client.Object(bucket_name=settings.s3_bucket_name, key=key).delete()

        return {"message": "File deleted successfully"}
    except ClientError as e:
        raise HTTPException(status_code=500, detail=f"Failed to delete file: {str(e)}")


@router.post("/copy")
async def copy_object(current_user: SupabaseUser, data: CopyFileRequest):
    """Delete an S3 object"""
    try:
        data.to = current_user.id + "/" + data.to
        data.from_ = current_user.id + "/" + data.from_

        s3_client = boto3.client(
            "s3",
            aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
            aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
            region_name=settings.AWS_REGION,
            endpoint_url=settings.s3_endpoint,
        )

        result = s3_client.get_object(Key=data.from_, Bucket=settings.s3_bucket_name)
        s3_client.upload_fileobj(result.get("Body"), settings.s3_bucket_name, data.to)
        return "/".join(data.to.split("/")[1:])
    except ClientError as e:
        raise HTTPException(status_code=500, detail=f"Failed to copy file: {str(e)}")
