import os

import boto3

from app.config import settings

if "AWS_LAMBDA_FUNCTION_NAME" in os.environ:
    s3 = boto3.resource("s3")
    bucket = s3.Bucket("tyce-dev")
else:
    s3 = boto3.resource(
        "s3",
        aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
        aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
        region_name=settings.AWS_REGION,
    )
    bucket = s3.Bucket(settings.s3_bucket_name)
