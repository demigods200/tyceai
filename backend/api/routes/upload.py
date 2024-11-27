from fastapi import APIRouter, HTTPException
import boto3
from botocore.exceptions import ClientError
import os
from dotenv import load_dotenv
from models.upload import PresignedUrlRequest

load_dotenv()

router = APIRouter(prefix="/api/upload", tags=["upload"])

@router.post("/presigned-url")
async def get_presigned_url(request: PresignedUrlRequest):
    try:
        s3_client = boto3.client(
            's3',
            aws_access_key_id=os.getenv('AWS_ACCESS_KEY_ID'),
            aws_secret_access_key=os.getenv('AWS_SECRET_ACCESS_KEY'),
            region_name=os.getenv('AWS_REGION')
        )
        
        urls = []
        for file_name, content_type in zip(request.file_names, request.content_types):
            try:
                s3_key = f"{request.folder_type.value}/{file_name}"
                presigned_url = s3_client.generate_presigned_url(
                    'put_object',
                    Params={
                        'Bucket': os.getenv('S3_BUCKET_NAME'),
                        'Key': s3_key,
                        'ContentType': content_type
                    },
                    ExpiresIn=600  # seconds
                )
                urls.append({
                    'file_name': file_name,
                    'presigned_url': presigned_url,
                    's3_key': s3_key
                })
            except ClientError as e:
                error_code = e.response.get('Error', {}).get('Code', 'Unknown')
                if error_code in ['InvalidAccessKeyId', 'SignatureDoesNotMatch']:
                    raise HTTPException(status_code=401, detail="Invalid AWS credentials")
                elif error_code == 'NoSuchBucket':
                    raise HTTPException(status_code=503, detail="S3 bucket not found")
                else:
                    raise HTTPException(status_code=500, detail=f"AWS error: {str(e)}")
                    
    except ValueError as e:
        raise HTTPException(status_code=400, detail=f"Invalid request data: {str(e)}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"An unexpected error occurred: {str(e)}")
    return {'urls': urls} 
