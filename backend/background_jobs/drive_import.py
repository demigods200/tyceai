# type: ignore
# pyright: reportUnusedCallResult=false

import asyncio
import logging
from itertools import batched

from fastapi import UploadFile
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import async_sessionmaker

from db.models import FileImportProgress, GoogleDriveCreds
from db.session import engine
from models.drive import ImportedFile
from services.google_drive import GoogleDriveService
from services.knowledge_base_service import KnowledgeBaseService

logger = logging.getLogger(__name__)


async def download_and_upload(
    user_id: str, folder_id: str, drive_file: ImportedFile, drive_service: GoogleDriveService
):
    """
    Download file from google drive and upload it to s3 and ingest it.
    """
    # Determine the S3 path (relative to user root)
    # Example: drive_file.path = "knowledge-base-uploads/subfolder/filename.docx"
    s3_path = "/".join(drive_file.path.split("/")[:-1])  # folder path without filename
    filename = drive_file.path.split("/")[-1]

    file = drive_service.get_file(drive_file.file_id, drive_file.export)
    file.seek(0)
    upload_file = UploadFile(filename=filename, file=file)

    kb_service = KnowledgeBaseService()
    try:
        await kb_service.upload_and_ingest_document(
            user_id=user_id,
            force=True,
            path=s3_path,
            file=upload_file,
        )
        session = async_sessionmaker(engine, expire_on_commit=False)()
        await session.execute(
            update(FileImportProgress)
            .where(FileImportProgress.file_id == folder_id, FileImportProgress.user_id == user_id)
            .values(imported_files=FileImportProgress.imported_files + 1)
        )
    except Exception as e:
        logger.error(e)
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

        drive_service = GoogleDriveService(access_token=creds.access_token, refresh_token=creds.refresh_token)
        promises = []
        logger.warning("looping over files")

        for imported_file in imported_files:
            progress = FileImportProgress(
                file_id=imported_file.file_id, file_name=imported_file.path.split("/")[-1], user_id=user_id
            )
            total_files = 0
            if imported_file.is_folder:
                logger.warning("walking folder")
                folder_content = drive_service.walk_drive_folder(imported_file.file_id, imported_file.path)
                for content in folder_content:
                    logger.warning(f"importing {content.path}")
                    promises.append(download_and_upload(user_id, imported_file.file_id, content, drive_service))
                    total_files += 1

            else:
                if imported_file.export:
                    imported_file.path += ".docx"
                promises.append(download_and_upload(user_id, imported_file.file_id, imported_file, drive_service))
                total_files += 1
            progress.total_files = total_files
            session.add(progress)
            await session.commit()
        for batch in batched(promises, 5):
            await asyncio.gather(*batch)
    except Exception as e:
        logger.error(f"Error during import from drive: {e}", exc_info=True)
