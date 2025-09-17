import boto3

from app.config import settings

s3 = boto3.resource(
    "s3",
    aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
    aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
    region_name=settings.AWS_REGION,
    endpoint_url=settings.s3_endpoint,
)

bucket = s3.Bucket(settings.s3_bucket_name)
