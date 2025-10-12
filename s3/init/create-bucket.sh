#!/usr/bin/env bash
awslocal s3 mb s3://$BUCKET_NAME
for folder in $(ls /home/$BUCKET_NAME); do
    awslocal s3 sync /home/${BUCKET_NAME}/$folder s3://$BUCKET_NAME/$folder
done
# awslocal sqs create-queue --queue-name IngestionQueue
