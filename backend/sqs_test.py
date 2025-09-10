import json
import os

import boto3

# Build the queue URL
queue_url = os.environ["SQS_INGESTION_QUEUE_URL"]
# Create SQS client
sqs = boto3.client("sqs", region_name=os.environ["AWS_REGION"])

# Message body
message_body = json.dumps(
    {
        "document_id": "ffe24e8a-5feb-447c-98da-b4ae4e0b8722",
        "user_id": "fe975482-ed3e-45c3-85f5-c44f8de750b5",
    }
)

# Send message
response = sqs.send_message(
    QueueUrl=queue_url,
    MessageBody=message_body,
)

print("Message sent! ID:", response["MessageId"])
