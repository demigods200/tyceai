import os

import boto3

from app.config import settings

if "AWS_LAMBDA_FUNCTION_NAME" in os.environ:
    sqs_queue = None
else:
    sqs = boto3.resource(
        "sqs",
        aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
        aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
        region_name=settings.AWS_REGION,
    )
    sqs_queue = sqs.Queue(settings.SQS_INGESTION_QUEUE_URL)
