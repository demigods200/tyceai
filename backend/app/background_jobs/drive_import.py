# type: ignore
# pyright: reportUnusedCallResult=false

import asyncio
import logging
import sys
from uuid import UUID

from fastapi import UploadFile
from google.auth.exceptions import RefreshError
from sqlalchemy import delete, select, update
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
        session = async_sessionmaker(engine, expire_on_commit=False)()
        files_to_import = [drive_file]
        if drive_file.mime_type == "application/vnd.google-apps.folder":
            print("walking folder", file=sys.stdout)
            files_to_import = drive_service.walk_drive_folder(drive_file.file_id, drive_file.path)
            await session.execute(
                update(FileImportProgress)
                .where(
                    FileImportProgress.file_id == drive_file.file_id,
                    FileImportProgress.user_id == user_id,
                )
                .values(total_files=len(files_to_import))
            )

        for file_to_import in files_to_import:
            s3_path = "/".join(file_to_import.path.split("/")[:-1])  # folder path without filename
            filename = file_to_import.path.split("/")[-1]

            file = drive_service.get_file(file_to_import.file_id, file_to_import.mime_type)
            upload_file = UploadFile(filename=filename, file=file)

            kb_service = KnowledgeBaseService()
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

        try:
            drive_service = GoogleDriveService(access_token=creds.access_token, refresh_token=creds.refresh_token)
        except RefreshError:
            stmt = delete(GoogleDriveCreds).where(GoogleDriveCreds.user_id == user_id)
            _ = await session.execute(stmt)
            stmt = delete(FileImportProgress).where(FileImportProgress.user_id == user_id)
            _ = await session.execute(stmt)
            raise Exception("Google Drive access is revoked")

        sem = asyncio.Semaphore(5)
        async with asyncio.TaskGroup() as tg:
            for file in imported_files:
                tg.create_task(download_and_upload(sem, user_id, file, drive_service))

    except Exception as e:
        logger.error(f"Error during import from drive: {e}", exc_info=True)
