from fastapi import APIRouter, HTTPException, Query
import boto3
from botocore.exceptions import ClientError
from config import settings
from models.upload import S3Folder, PresignedUrlRequest

from config import settings

router = APIRouter(prefix="/s3", tags=["s3"])


@router.get("/list")
async def list_s3_objects(folder: S3Folder, include_folders: bool = False, recursive: bool = False):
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
        )

        prefix = f"{folder.value}/"

        # If not recursive, we need to simulate folder-like behavior
        kwargs = {"Bucket": settings.S3_BUCKET_NAME, "Prefix": prefix}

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
                            "id": item["Key"],
                            "name": item["Key"].split("/")[-1],
                            "path": item["Key"],
                            "uploadDate": item["LastModified"].isoformat(),
                            "size": item["Size"],
                            "isFolder": is_folder,
                        }
                    )

        # Handle prefixes (folders) when using delimiter
        if not recursive and "CommonPrefixes" in response:
            for prefix in response["CommonPrefixes"]:
                folder_name = prefix["Prefix"].split("/")[-2]  # -2 because -1 would be empty due to trailing slash
                objects.append(
                    {
                        "id": prefix["Prefix"],
                        "name": folder_name,
                        "path": prefix["Prefix"],
                        "uploadDate": None,  # Folders don't have upload dates
                        "size": 0,
                        "isFolder": True,
                    }
                )

        return objects

    except ClientError as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/presigned-url")
async def get_presigned_url(request: PresignedUrlRequest):
    try:
        s3_client = boto3.client(
            "s3",
            aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
            aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
            region_name=settings.AWS_REGION,
        )

        urls = []
        for file_name, content_type in zip(request.file_names, request.content_types):
            try:
                s3_key = f"{request.folder_type.value}/{file_name}"
                presigned_url = s3_client.generate_presigned_url(
                    "put_object",
                    Params={"Bucket": settings.S3_BUCKET_NAME, "Key": s3_key, "ContentType": content_type},
                    ExpiresIn=600,  # seconds
                )
                urls.append({"file_name": file_name, "presigned_url": presigned_url, "s3_key": s3_key})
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
    return {"urls": urls}
