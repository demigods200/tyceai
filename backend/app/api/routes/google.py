import asyncio
from typing import Annotated
from urllib.parse import unquote

from fastapi import APIRouter, Cookie, Depends, Header, HTTPException, Query, Request, Response, status
from fastapi.datastructures import URL
from fastapi.responses import RedirectResponse
from google.auth.exceptions import RefreshError
from sqlalchemy import delete, insert, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.background_jobs.drive_import import import_from_drive
from app.config import settings
from app.db.models import FileImportProgress, GoogleDriveCreds, User
from app.db.session import DatabaseSession, get_db
from app.models.drive import ImportedFile
from app.scheduler import scheduler
from app.services.google_drive import GoogleDriveService
from app.utils.clients import get_supabase_client
from app.utils.email import validate_team_drive_access
from app.utils.users import SupabaseUser

router = APIRouter(prefix="/google", tags=["Google"], redirect_slashes=False)


@router.get("/")
async def get_auth_url(
    request: Request,
    token: Annotated[str | None, Cookie()] = None,
    referer: Annotated[str | None, Header()] = None,
    _next: Annotated[str | None, Query(alias="next")] = None,
):
    if _next:
        _next = str(URL(unquote(str(request.url).split("next=")[1])).include_query_params(drive=""))

    if not token:
        return RedirectResponse(url=_next or referer or "")

    supabase_client = await get_supabase_client()
    user_resp = await supabase_client.auth.get_user(token)
    if user_resp is None:
        return RedirectResponse(url=_next or referer or "")
    current_user = user_resp.user

    host = request.url.hostname or ""
    if port := request.url.port:
        host = "http://" + host + ":" + str(port)
    else:
        host = "https://" + host
    path = f"{host}/google/callback"

    drive_service = GoogleDriveService(email=current_user.email or "")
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
    user = await session.get(User, user_id)
    if not user:
        return RedirectResponse(url=_next)
    drive_service = GoogleDriveService(user.email)
    host = request.url.hostname or ""
    if port := request.url.port:
        host = "http://" + host + ":" + str(port)
    else:
        host = "https://" + host
    url = f"{host}/google/callback"
    credentials = drive_service.get_credentials_from_code(code, url)
    await session.execute(delete(GoogleDriveCreds).where(GoogleDriveCreds.user_id == user_id))
    creds = GoogleDriveCreds(
        access_token=credentials.token,
        refresh_token=credentials.refresh_token,
        user_id=user_id,
    )
    session.add(creds)
    await session.commit()
    return RedirectResponse(url=_next)


@router.get("/token")
async def get_access_token(session: Annotated[AsyncSession, Depends(get_db)], current_user: SupabaseUser):
    stmt = select(GoogleDriveCreds).where(GoogleDriveCreds.user_id == current_user.id)
    creds = await session.scalar(stmt)
    if not creds:
        return {"access_token": None}
    try:
        service = GoogleDriveService(
            email=current_user.email or "", access_token=creds.access_token, refresh_token=creds.refresh_token
        )
        if not service.credentials:
            raise HTTPException(status_code=401, detail="Google Drive not authenticated")
    except RefreshError:
        stmt = delete(GoogleDriveCreds).where(GoogleDriveCreds.user_id == current_user.id)
        _ = await session.execute(stmt)
        raise HTTPException(status_code=401, detail="Google Drive access is revoked")
    return {"access_token": service.credentials.token}


@router.post("/files/import")
async def import_files(files: list[ImportedFile], current_user: SupabaseUser, session: DatabaseSession):
    # Check if user is trying to import to shared-drives (shared drives) with a public email domain
    for file in files:
        validate_team_drive_access(current_user.email, file.file_path)

    _ = await clear_progress(session, current_user)
    for file in files:
        if office_mime := GoogleDriveService.MIME_MAP.get(file.mime_type):
            ext = GoogleDriveService.EXTENSION_MAP.get(office_mime, "")
            file.file_name += ext

    stmt = (
        insert(FileImportProgress)
        .values(
            [
                {
                    "file_id": file.file_id,
                    "file_name": file.file_name,
                    "file_path": file.file_path,
                    "mime_type": file.mime_type,
                    "user_id": current_user.id,
                    "total_files": [file.model_dump()],
                }
                for file in files
            ]
        )
        .returning(FileImportProgress.id)
    )

    results = await session.scalars(stmt)

    _ = scheduler.add_job(import_drive_job, args=(current_user.id, list(results.all())))
    return Response(status_code=status.HTTP_202_ACCEPTED)


def import_drive_job(current_user_id: str, import_progress_ids: list[int]):
    asyncio.run(import_from_drive(current_user_id, import_progress_ids))


@router.post("/files/download")
async def download_files(
    file: ImportedFile,
    current_user: SupabaseUser,
    session: DatabaseSession,
):
    stmt = select(GoogleDriveCreds).where(GoogleDriveCreds.user_id == current_user.id)
    creds = await session.scalar(stmt)
    if not creds:
        raise Exception("Google Drive not authenticated")

    drive_service = GoogleDriveService(
        email=current_user.email or "", access_token=creds.access_token, refresh_token=creds.refresh_token
    )
    content = drive_service.get_file(file.file_id, file.mime_type)
    content_type = GoogleDriveService.MIME_MAP.get(file.mime_type, file.mime_type)
    return Response(content.read(), media_type=content_type)


@router.get("/files/import/progress")
async def import_progress(
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: SupabaseUser,
):
    stmt = select(FileImportProgress).where(
        FileImportProgress.user_id == current_user.id, FileImportProgress.status != "canceled"
    )
    progress = await session.scalars(stmt)
    return [*progress.all()]


@router.post("/files/import/progress/clear")
async def clear_progress(
    session: Annotated[AsyncSession, Depends(get_db)],
    current_user: SupabaseUser,
):
    stmt = select(FileImportProgress).where(FileImportProgress.user_id == current_user.id)
    results = await session.scalars(stmt)
    for result in results.all():
        if len(result.imported_files) + len(result.failed_files.keys()) == len(result.total_files):
            await session.delete(result)
        else:
            result.status = "canceled"
    await session.commit()
    return True
