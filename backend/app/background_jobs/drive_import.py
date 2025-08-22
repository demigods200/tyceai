# type: ignore
# pyright: reportUnusedCallResult=false

import asyncio
import logging
from itertools import batched
from uuid import UUID

from fastapi import UploadFile
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import async_sessionmaker

from app.db.models import FileImportProgress, GoogleDriveCreds
from app.db.session import engine
from app.models.drive import ImportedFile
from app.services.google_drive import GoogleDriveService
from app.services.knowledge_base_service import KnowledgeBaseService

logger = logging.getLogger(__name__)


async def download_and_upload(
    sem: asyncio.Semaphore,
    user_id: str,
    drive_file: ImportedFile,
    drive_service: GoogleDriveService,
):
    """
    Download file from google drive and upload it to s3 and ingest it.
    """
    # Determine the S3 path (relative to user root)
    # Example: drive_file.path = "knowledge-base-uploads/subfolder/filename.docx"
    async with sem:
        s3_path = "/".join(drive_file.path.split("/")[:-1])  # folder path without filename
        filename = drive_file.path.split("/")[-1]

        file = drive_service.get_file(drive_file.file_id, drive_file.mime_type)
        file.seek(0)
        upload_file = UploadFile(filename=filename, file=file)

        kb_service = KnowledgeBaseService()
        session = async_sessionmaker(engine, expire_on_commit=False)()
        try:
            await kb_service.upload_and_ingest_document(
                document_id=None,
                user_id=UUID(user_id),
                folder_path=s3_path,
                file=upload_file,
            )
            await session.execute(
                update(FileImportProgress)
                .where(
                    FileImportProgress.file_id == drive_file.file_id,
                    FileImportProgress.user_id == user_id,
                )
                .values(imported_files=FileImportProgress.imported_files + 1)
            )
        except Exception as e:
            logger.error(e)
            await session.execute(
                update(FileImportProgress)
                .where(
                    FileImportProgress.file_id == drive_file.file_id,
                    FileImportProgress.user_id == user_id,
                )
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

        drive_service = GoogleDriveService(access_token=creds.access_token, refresh_token=creds.refresh_token)
        logger.warning("looping over files")

        sem = asyncio.Semaphore(5)
        async with asyncio.TaskGroup() as tg:
            for file in imported_files:
                tg.create_task(download_and_upload(sem, user_id, file, drive_service))

    except Exception as e:
        logger.error(f"Error during import from drive: {e}", exc_info=True)
