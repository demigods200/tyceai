import logging
from pathlib import Path

import boto3
from botocore.exceptions import ClientError

from config import settings

logger = logging.getLogger(__name__)


def _download_s3_folder_recursive(s3_client, bucket_name: str, s3_folder: str, local_dir: Path):
    """
    Downloads a folder from S3 recursively. Internal helper function.
    """
    paginator = s3_client.get_paginator("list_objects_v2")
    try:
        # Ensure the S3 folder prefix ends with a slash for accurate listing
        s3_folder_prefix = s3_folder if s3_folder.endswith("/") else f"{s3_folder}/"
        pages = paginator.paginate(Bucket=bucket_name, Prefix=s3_folder_prefix)

        object_count = 0
        for page in pages:
            if "Contents" not in page:
                continue
            for obj in page["Contents"]:
                object_key = obj["Key"]
                # Prevent downloading the placeholder object for the folder itself
                if object_key.endswith("/"):
                    continue

                object_count += 1
                relative_path = Path(object_key).relative_to(Path(s3_folder))
                target_path = local_dir / relative_path
                target_path.parent.mkdir(parents=True, exist_ok=True)

                logger.debug(f"Downloading s3://{bucket_name}/{object_key} to {target_path}")
                try:
                    s3_client.download_file(bucket_name, object_key, str(target_path))
                except ClientError as e:
                    logger.error(f"Failed to download {object_key}: {e}")
                    raise

        if object_count == 0:
            logger.warning(f"No objects found in s3://{bucket_name}/{s3_folder_prefix}. Check prefix and bucket.")
            return False
        else:
            logger.info(f"Successfully downloaded {object_count} objects from s3://{bucket_name}/{s3_folder_prefix}")
        return True

    except ClientError as e:
        logger.error(
            f"Failed to list or download objects in bucket '{bucket_name}' with prefix '{s3_folder_prefix}': {e}"
        )
        return False


def download_model_artifacts():
    """
    Downloads model artifacts specified in settings from S3 to a local path.
    Handles initialization of S3 client and paths based on config.
    Returns True on success, False on failure.
    """
    logger.info("Attempting to download model artifacts...")
    try:
        s3_client = boto3.client(
            "s3",
            aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
            aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
            region_name=settings.AWS_REGION,
            endpoint_url=settings.s3_endpoint,
        )

        local_dir = Path(settings.LOCAL_MODEL_ARTIFACTS_PATH)
        local_dir.mkdir(parents=True, exist_ok=True)

        bucket_name = settings.s3_bucket_name
        s3_prefix = settings.S3_MODEL_ARTIFACTS_PATH

        logger.info(f"Syncing model artifacts from s3://{bucket_name}/{s3_prefix} to {local_dir}")
        success = _download_s3_folder_recursive(
            s3_client=s3_client,
            bucket_name=bucket_name,
            s3_folder=s3_prefix,
            local_dir=local_dir,
        )

        if success:
            logger.info("Model artifacts download process completed successfully.")
            return True
        else:
            logger.error("Model artifacts download process failed.")
            return False

    except Exception as e:
        logger.exception(f"An unexpected error occurred during model artifact download: {e}")
        return False
