import os

import boto3

from app.config import settings

if "LAMBDA_TASK_ROOT" in os.environ:
    s3 = boto3.resource(
        "s3",
        aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
        aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
        region_name=settings.AWS_REGION,
    )
    bucket = s3.Bucket(settings.s3_bucket_name)
else:
    s3 = boto3.resource("s3")
    bucket = s3.Bucket("tyce-dev")
