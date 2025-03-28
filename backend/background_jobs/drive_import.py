# type: ignore
# pyright: reportUnusedCallResult=false

import logging
import asyncio
from itertools import batched

import boto3
from fastapi import UploadFile
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import async_sessionmaker
from config import settings
from db.models import FileImportProgress
from db.session import engine
from db.models import GoogleDriveCreds
from models.drive import ImportedFile
from services.google_drive import GoogleDriveService
from services.knowledge_base_service import KnowledgeBaseService


logger = logging.getLogger(__name__)


async def download_and_upload(
    user_id: str,
    folder_id: str,
    drive_file: ImportedFile,
    drive_service: GoogleDriveService
):
    """
    Download file from google drive and upload it to s3
    """
    drive_file.path = user_id + "/" + drive_file.path
    session = async_sessionmaker(engine, expire_on_commit=False)()
    s3_client = boto3.client(
        "s3",
        aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
        aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
        region_name=settings.AWS_REGION,
        endpoint_url=settings.s3_endpoint,
    )
    file = drive_service.get_file(drive_file.file_id, drive_file.export)
    s3_client.put_object(Bucket=settings.s3_bucket_name, Key=drive_file.path, Body=file)
    # move file pointer to beginning of file
    file.seek(0)
    file_copy = UploadFile(filename=drive_file.path.split("/")[-1], file=file)
    knowledge_base_service = KnowledgeBaseService()
    try:
        logger.warning("ingesting document")
        await knowledge_base_service.ingest_document(
            session, file_copy, drive_file.path
        )
        await session.execute(
            update(FileImportProgress)
            .where(FileImportProgress.file_id == folder_id, FileImportProgress.user_id == user_id)
            .values(imported_files=FileImportProgress.imported_files + 1)
        )
    except Exception as e:
        logger.error(e)
        s3_client.delete_object(Bucket=settings.s3_bucket_name, Key=drive_file.path)
        await session.execute(
            update(FileImportProgress)
            .where(FileImportProgress.file_id == folder_id, FileImportProgress.user_id == user_id)
            .values(failed_files=FileImportProgress.failed_files + 1)
        )
    await session.commit()

async def import_from_drive(user_id: str, imported_files: list[ImportedFile]):
    try:
        session = async_sessionmaker(engine, expire_on_commit=False)()
        stmt = select(GoogleDriveCreds).where(GoogleDriveCreds.user_id == user_id)
        creds = await session.scalar(stmt)
        if not creds:
            raise Exception("Google Drive not authenticated")

        drive_service = GoogleDriveService(
            access_token=creds.access_token, refresh_token=creds.refresh_token
        )
        promises = []
        logger.warning("looping over files")

        for imported_file in imported_files:
            progress = FileImportProgress(
                file_id=imported_file.file_id,
                file_name=imported_file.path.split("/")[-1],
                user_id=user_id
            )
            total_files = 0
            if imported_file.is_folder:
                logger.warning("walking folder")
                folder_content = drive_service.walk_drive_folder(
                    imported_file.file_id, imported_file.path
                )
                for content in folder_content:
                    logger.warning(f"importing {content.path}")
                    promises.append(
                        download_and_upload(
                            user_id,
                            imported_file.file_id,
                            content,
                            drive_service
                        )
                    )
                    total_files += 1

            else:
                promises.append(
                    download_and_upload(
                        user_id,
                        imported_file.file_id,
                        imported_file,
                        drive_service
                    )
                )
                total_files += 1
            progress.total_files = total_files
            session.add(progress)
            await session.commit()
        for batch in batched(promises, 5):
            await asyncio.gather(*batch)
    except Exception as e:
        logger.error(f"Error during import from drive: {e}", exc_info=True)
