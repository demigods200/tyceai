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
        "document_id": "ffe24e8a-5feb-447c-98da-b4ae4e0b8722",
        "user_id": "fe975482-ed3e-45c3-85f5-c44f8de750b5",
    }
)

# Send message
response = sqs.send_message(
    # QueueUrl=queue_url,
    QueueUrl="https://sqs.ca-central-1.amazonaws.com/277707118968/tyce-mac-IngestionQueueQueue-choamuuz",
    MessageBody=message_body,
)

print("Message sent! ID:", response["MessageId"])
