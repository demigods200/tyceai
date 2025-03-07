from typing import Annotated

from fastapi import (
    APIRouter,
    BackgroundTasks,
    Cookie,
    Depends,
    HTTPException,
    Header,
    Query,
    Request,
    Response,
    status,
)
from fastapi.responses import RedirectResponse
from google.auth.transport.requests import Request as GoogleRequest
from google.oauth2.credentials import Credentials
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from background_jobs.drive_import import import_from_drive
from config import settings
from db.models.file_import_progress import FileImportProgress
from db.models.google_drive_creds import GoogleDriveCreds
from db.session import get_db
from models.drive import ImportedFile
from services.google_drive import GoogleDriveService

router = APIRouter(prefix="/google", tags=["Google"])

TEST_USER_ID = "test_user"  # Hardcoded user ID for testing


@router.get("/")
async def get_auth_url(
    request: Request,
    referer: Annotated[str, Header()],
    _next: Annotated[str | None, Query(alias="next")] = None,
):
    path = str(request.url.remove_query_params("next")) + "callback"
    drive_service = GoogleDriveService()
    auth_url = drive_service.get_auth_url(path)
    response = RedirectResponse(url=auth_url)
    response.set_cookie(
        "next", _next or referer, expires=1800
    )  # expire after a 30 minutes
    return response


@router.get("/callback")
async def handle_auth_callback(
    code: str,
    request: Request,
    _next: Annotated[str, Cookie(alias="next")],
    session: AsyncSession = Depends(get_db),
):
    drive_service = GoogleDriveService()
    url = str(request.url.remove_query_params(["state", "code", "scope"]))
    credentials = drive_service.get_credentials_from_code(code, url)
    creds = GoogleDriveCreds(
        access_token=credentials.token, refresh_token=credentials.refresh_token
    )
    session.add(creds)
    await session.commit()
    return RedirectResponse(url=_next)


@router.get("/token")
async def get_access_token(
    session: AsyncSession = Depends(get_db),
):
    stmt = select(GoogleDriveCreds)
    creds = await session.scalar(stmt)
    if not creds:
        raise HTTPException(status_code=401, detail="Google Drive not authenticated")
    credentials = Credentials(
        client_id=settings.GOOGLE_CLIENT_ID,
        client_secret=settings.GOOGLE_CLIENT_SECRET,
        token=creds.access_token,
        token_uri="https://oauth2.googleapis.com/token",
        refresh_token=creds.refresh_token,
    )
    credentials.refresh(GoogleRequest())
    return {"access_token": credentials.token}


@router.post("/files/import")
async def import_file(
    files: list[ImportedFile],
    background_tasks: BackgroundTasks,
):
    background_tasks.add_task(
        import_from_drive,
        TEST_USER_ID,
        files,
    )
    return Response(status_code=status.HTTP_202_ACCEPTED)


@router.get("/files/import/progress")
async def import_progress(
    session: AsyncSession = Depends(get_db),
):
    stmt = select(FileImportProgress)
    progress = await session.scalars(stmt)
    return [*progress.all()]


@router.post("/files/import/progress/clear")
async def clear_progress(
    session: AsyncSession = Depends(get_db),
):
    stmt = delete(FileImportProgress).where(FileImportProgress.imported_files == FileImportProgress.total_files)
    await session.execute(stmt)
    return True
