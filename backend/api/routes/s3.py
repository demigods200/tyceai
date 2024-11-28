from fastapi import APIRouter, HTTPException, Query
import boto3
from botocore.exceptions import ClientError
from config import settings
from models.upload import S3Folder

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
