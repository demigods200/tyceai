# type: ignore
# pyright: reportUnusedCallResult=false

import asyncio
import logging
from uuid import UUID

from fastapi import UploadFile
from google.auth.exceptions import RefreshError
from sqlalchemy import delete, select

from app.db.models import FileImportProgress, GoogleDriveCreds
from app.db.session import get_db_session
from app.models.drive import ImportedFile
from app.models.s3 import S3Folder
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
        async with get_db_session() as session:
            files_to_import = [drive_file]
            stmt = select(FileImportProgress).where(
                FileImportProgress.file_id == drive_file.file_id,
                FileImportProgress.user_id == user_id,
            )

            progress = await session.scalar(stmt)

            if progress is None:
                return

            if drive_file.mime_type == "application/vnd.google-apps.folder":
                files_to_import = drive_service.walk_drive_folder(
                    drive_file.file_id, drive_file.file_path + "/" + drive_file.file_name
                )

            progress.total_files = list(map(lambda x: x.model_dump(), files_to_import))
            await session.commit()

            for file_to_import in files_to_import:
                try:
                    # folder path without filename
                    s3_path = file_to_import.file_path
                    filename = file_to_import.file_name

                    if not S3Folder.validate_extension(filename, S3Folder.DOCUMENTS.value):
                        raise Exception("Unsupported file format")

                    file = drive_service.get_file(file_to_import.file_id, file_to_import.mime_type)
                    upload_file = UploadFile(filename=filename, file=file)

                    kb_service = KnowledgeBaseService()
                    await kb_service.upload_and_ingest_document(
                        document_id=None,
                        user_id=UUID(user_id),
                        folder_path=s3_path,
                        file=upload_file,
                    )
                    progress.imported_files = [*progress.imported_files, file_to_import.file_id]
                except Exception as e:
                    logger.error(e)
                    progress.failed_files = {**progress.failed_files, file_to_import.file_id: str(e)}
                await session.commit()


async def import_from_drive(user_id: str, imported_files: list[ImportedFile]):
    try:
        async with get_db_session() as session:
            stmt = select(GoogleDriveCreds).where(GoogleDriveCreds.user_id == user_id)
            creds = await session.scalar(stmt)
            if not creds:
                raise Exception("Google Drive not authenticated")

            try:
                # scopes doesn't matter here that's why passing empty email
                drive_service = GoogleDriveService(
                    email="",
                    access_token=creds.access_token,
                    refresh_token=creds.refresh_token,
                )
            except RefreshError:
                await session.delete(creds)
                stmt = delete(FileImportProgress).where(FileImportProgress.user_id == user_id)
                _ = await session.execute(stmt)
                raise Exception("Google Drive access is revoked")

            sem = asyncio.Semaphore(5)
            async with asyncio.TaskGroup() as tg:
                for file in imported_files:
                    tg.create_task(download_and_upload(sem, user_id, file, drive_service))

    except Exception as e:
        logger.error(f"Error during import from drive: {e}", exc_info=True)
        raise e
