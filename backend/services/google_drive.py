from __future__ import annotations
from datetime import datetime, timedelta
import logging
import os
from typing import TYPE_CHECKING

from config import settings
from google.oauth2.credentials import Credentials, _GOOGLE_OAUTH2_TOKEN_ENDPOINT
from google.auth.transport.requests import Request
from google.auth.external_account_authorized_user import (
    Credentials as ExternalCredentials,
)
from google_auth_oauthlib.flow import Flow
from googleapiclient.discovery import build
from googleapiclient.http import MediaIoBaseDownload
from io import BytesIO

from models.drive import ImportedFile

logger = logging.getLogger(__name__)


os.environ['OAUTHLIB_RELAX_TOKEN_SCOPE'] = '1'

class GoogleDriveService:
    SCOPES: list[str] = [
        "https://www.googleapis.com/auth/drive.readonly",
        "https://www.googleapis.com/auth/drive.file",
    ]

    if TYPE_CHECKING:
        from googleapiclient._apis.drive.v3 import DriveResource

        service: DriveResource | None
        credentials: Credentials | None

    def __init__(
        self, access_token: str | None = None, refresh_token: str | None = None
    ):
        if access_token and refresh_token:
            self.credentials = Credentials(
                client_id=settings.GOOGLE_CLIENT_ID,
                client_secret=settings.GOOGLE_CLIENT_SECRET,
                expiry=datetime.now() + timedelta(hours=3),
                token=access_token,
                token_uri=_GOOGLE_OAUTH2_TOKEN_ENDPOINT,
                refresh_token=refresh_token,
            )
            self.credentials.refresh(Request())
        else:
            self.credentials = None
        self.service = None
        if self.credentials:
            self.service = build("drive", "v3", credentials=self.credentials)

    def get_auth_url(self, redirect_uri: str) -> str:
        flow = Flow.from_client_config(
            {
                "web": {
                    "client_id": settings.GOOGLE_CLIENT_ID,
                    "client_secret": settings.GOOGLE_CLIENT_SECRET,
                    "auth_uri": "https://accounts.google.com/o/oauth2/auth",
                    "token_uri": "https://oauth2.googleapis.com/token",
                    "redirect_uris": [redirect_uri],
                    "scopes": self.SCOPES,

                }
            },
            self.SCOPES,
        )
        flow.redirect_uri = redirect_uri
        auth_url, _ = flow.authorization_url(
            access_type="offline", include_granted_scopes="true", prompt="consent"
        )
        return auth_url

    def get_credentials_from_code(
        self, code: str, redirect_uri: str
    ) -> Credentials | ExternalCredentials:
        flow = Flow.from_client_config(
            {
                "web": {
                    "client_id": settings.GOOGLE_CLIENT_ID,
                    "client_secret": settings.GOOGLE_CLIENT_SECRET,
                    "auth_uri": "https://accounts.google.com/o/oauth2/auth",
                    "token_uri": "https://oauth2.googleapis.com/token",
                    "redirect_uris": [redirect_uri],
                    "scopes": self.SCOPES,
                }
            },
            self.SCOPES,
        )
        flow.redirect_uri = redirect_uri
        flow.fetch_token(code=code)
        return flow.credentials

    def list_files(self, query: str = ""):
        if not self.service:
            raise ValueError("Service not initialized")

        results = (
            self.service.files()
            .list(
                q=query, pageSize=100, fields="files(id, name, mimeType, modifiedTime)"
            )
            .execute()
        )

        return results.get("files", [])

    def get_file(self, file_id: str, export: bool = False) -> BytesIO:
        if not self.service or not self.credentials:
            raise ValueError("Service not initialized")

        if self.credentials.expired:
            self.credentials.refresh(Request())

        if export:
            request = self.service.files().export_media(
                fileId=file_id,
                mimeType="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        else:
            request = self.service.files().get_media(fileId=file_id)
        file = BytesIO()
        downloader = MediaIoBaseDownload(file, request)
        done = False
        while done is False:
            _, done = downloader.next_chunk()
        file.seek(0)
        return file

    def walk_drive_folder(self, folder_id: str, path: str):
        if not self.service or not self.credentials:
            raise ValueError("Service not initialized")

        if self.credentials.expired:
            self.credentials.refresh(Request())

        request = self.service.files().list(
            q=f"'{folder_id}' in parents",
            includeTeamDriveItems=True,
            supportsAllDrives=True,
        )
        file_list = request.execute()
        logger.warning(f"got {len(file_list.get('files', []))} files")
        for file in file_list.get("files", []):
            if file.get("mimeType") == "application/vnd.google-apps.folder":
                yield from self.walk_drive_folder(
                    file.get("id", ""), "/".join([path, file.get("name", "")])
                )
            else:
                is_google_doc = file.get("mimeType", "").startswith("application/vnd.google-apps")
                filename = file.get("name", "")
                if is_google_doc:
                    filename += ".docx"
                yield ImportedFile(
                    path="/".join([path, filename]),
                    file_id=file.get("id", ""),
                    is_folder=False,
                    export=is_google_doc,
                )
