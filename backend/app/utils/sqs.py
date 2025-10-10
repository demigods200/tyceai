import boto3

from app.config import settings

sqs = boto3.resource(
    "sqs",
    aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
    aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
    region_name=settings.AWS_REGION,
    endpoint_url=settings.s3_endpoint,
)
sqs_queue = sqs.Queue(settings.SQS_INGESTION_QUEUE_URL)
