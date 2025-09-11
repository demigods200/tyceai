import json
import os

import boto3

# Build the queue URL
queue_url = "https://sqs.ca-central-1.amazonaws.com/277707118968/tyce-dev-IngestionQueueQueue-tnkhsbxd"
# Create SQS client
sqs = boto3.client("sqs", region_name=os.environ["AWS_REGION"])

# Message body
message_body = json.dumps(
    {"document_id": "049b4d00-6b10-472d-a43c-a4d68ae7c8b4", "user_id": "badc342f-9730-43dd-a46d-a649d90d6162"}
)

# Send message
response = sqs.send_message(
    QueueUrl=queue_url,
    MessageBody=message_body,
)

print("Message sent! ID:", response["MessageId"])
