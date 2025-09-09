import json

import boto3

# Replace with your SQS ARN
QUEUE_ARN = "arn:aws:sqs:ca-central-1:699041963059:tyce-mac-IngestionQueueQueue-tmcxrczk"

# Extract region, account, and queue name from ARN
arn_parts = QUEUE_ARN.split(":")
region = arn_parts[3]
account_id = arn_parts[4]
queue_name = arn_parts[5]

# Build the queue URL
queue_url = f"https://sqs.{region}.amazonaws.com/{account_id}/{queue_name}"

# Create SQS client
sqs = boto3.client("sqs", region_name=region)

# Message body
message_body = json.dumps(
    {
        "document_id": "0047dd80-1e5f-4192-9810-998e44a1a9fa",
        "user_id": "c9d0e5b9-5000-40fc-a2f6-0addbf9aa586",
    }
)

# Send message
response = sqs.send_message(
    # QueueUrl=queue_url,
    QueueUrl="https://sqs.ca-central-1.amazonaws.com/699041963059/tyce-mac-IngestionQueueQueue-tmcxrczk",
    MessageBody=message_body,
)

print("Message sent! ID:", response["MessageId"])
