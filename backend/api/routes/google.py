from typing import Annotated
from urllib.parse import unquote

from fastapi import APIRouter, BackgroundTasks, Cookie, Depends, Header, HTTPException, Query, Request, Response, status
from fastapi.responses import RedirectResponse
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from background_jobs.drive_import import import_from_drive
from config import settings
from db.models import FileImportProgress, GoogleDriveCreds
from db.session import DatabaseSession, get_db
from models.drive import ImportedFile
from services.google_drive import GoogleDriveService
from utils.logger import logger
from utils.users import SupabaseUser

router = APIRouter(prefix="/google", tags=["Google"], redirect_slashes=False)


@router.get("/")
async def get_auth_url(
    request: Request,
    current_user: SupabaseUser,
    referer: Annotated[str | None, Header()] = None,
    _next: Annotated[str | None, Query(alias="next")] = None,
):
    host = request.url.hostname or ""
    if port := request.url.port:
        host = "http://" + host + ":" + str(port)
    else:
        host = "https://" + host
    path = f"{host}/google/callback"
    if _next:
        _next = unquote(str(request.url).split("next=")[1])
    drive_service = GoogleDriveService()
    auth_url = drive_service.get_auth_url(path)
    response = RedirectResponse(url=auth_url)
    response.set_cookie(
        "user_id",
        current_user.id,
        expires=1800,
        secure=settings.ENVIRONMENT != "local",
        samesite="lax",
        httponly=True,
        domain="tyce.ai" if settings.ENVIRONMENT != "local" else None,
    )
    response.set_cookie(
        "next",
        _next or referer or "",
        expires=1800,
        secure=settings.ENVIRONMENT != "local",
        samesite="lax",
        httponly=True,
        domain="tyce.ai" if settings.ENVIRONMENT != "local" else None,
    )  # expire after a 30 minutes
    return response


@router.get("/callback")
async def handle_auth_callback(
    request: Request,
    _next: Annotated[str, Cookie(alias="next")],
    user_id: Annotated[str, Cookie()],
    session: Annotated[AsyncSession, Depends(get_db)],
    code: str | None = None,
):
    if request.query_params.get("error") == "access_denied" or not code:
        return RedirectResponse(url=_next)
    drive_service = GoogleDriveService()
    host = request.url.hostname or ""
    if port := request.url.port:
        host = "http://" + host + ":" + str(port)
    else:
        host = "https://" + host
    url = f"{host}/google/callback"
    credentials = drive_service.get_credentials_from_code(code, url)
    creds = GoogleDriveCreds(access_token=credentials.token, refresh_token=credentials.refresh_token, user_id=user_id)
    session.add(creds)
    await session.commit()
    return RedirectResponse(url=_next)


@router.get("/token")
async def get_access_token(session: Annotated[AsyncSession, Depends(get_db)], current_user: SupabaseUser):
    stmt = select(GoogleDriveCreds).where(GoogleDriveCreds.user_id == current_user.id)
    creds = await session.scalar(stmt)
    if not creds:
        return {"access_token": None}
    service = GoogleDriveService(access_token=creds.access_token, refresh_token=creds.refresh_token)
    if not service.credentials:
        raise HTTPException(status_code=401, detail="Google Drive not authenticated")
    return {"access_token": service.credentials.token}


@router.post("/files/import")
async def import_files(files: list[ImportedFile], background_tasks: BackgroundTasks, current_user: SupabaseUser):
    background_tasks.add_task(
        import_from_drive,
        current_user.id,
        files,
    )
    return Response(status_code=status.HTTP_202_ACCEPTED)


@router.post("/files/download")
async def import_files(
    file: ImportedFile,
    current_user: SupabaseUser,
    session: DatabaseSession,
):
    stmt = select(GoogleDriveCreds).where(GoogleDriveCreds.user_id == current_user.id)
    creds = await session.scalar(stmt)
    if not creds:
        raise Exception("Google Drive not authenticated")

    drive_service = GoogleDriveService(access_token=creds.access_token, refresh_token=creds.refresh_token)
    content = drive_service.get_file(file.file_id, file.export)
    content_type = "application/octet-stream"

    if file.mime_type:
        content_type = file.mime_type
    if file.export:
        content_type = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"

    return Response(content.read(), media_type=content_type)


@router.get("/files/import/progress")
async def import_progress(
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: SupabaseUser,
):
    stmt = select(FileImportProgress).where(FileImportProgress.user_id == current_user.id)
    progress = await session.scalars(stmt)
    return [*progress.all()]


@router.post("/files/import/progress/clear")
async def clear_progress(
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: SupabaseUser,
):
    stmt = delete(FileImportProgress).where(
        FileImportProgress.imported_files == FileImportProgress.total_files,
        FileImportProgress.user_id == current_user.id,
    )
    await session.execute(stmt)
    return True
