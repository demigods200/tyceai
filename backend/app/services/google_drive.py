from __future__ import annotations

import logging
import os
from datetime import datetime, timedelta
from io import BytesIO
from typing import TYPE_CHECKING

import httpx
from google.auth.external_account_authorized_user import Credentials as ExternalCredentials
from google.auth.transport.requests import Request
from google.oauth2.credentials import _GOOGLE_OAUTH2_TOKEN_ENDPOINT, Credentials
from google_auth_oauthlib.flow import Flow
from googleapiclient.discovery import build
from googleapiclient.http import MediaIoBaseDownload

from app.config import settings
from app.models.drive import ImportedFile

logger = logging.getLogger(__name__)


os.environ["OAUTHLIB_RELAX_TOKEN_SCOPE"] = "1"


class GoogleDriveService:
    MIME_MAP = {
        "application/vnd.google-apps.document": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "application/vnd.google-apps.spreadsheet": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "application/vnd.google-apps.presentation": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    }

    EXTENSION_MAP = {
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ".xlsx",
        "application/vnd.openxmlformats-officedocument.presentationml.presentation": ".pptx",
    }

    SCOPES: list[str] = [
        "https://www.googleapis.com/auth/drive.file",
    ]

    if TYPE_CHECKING:
        from googleapiclient._apis.drive.v3 import DriveResource

        service: DriveResource | None
        credentials: Credentials | None
        email: str | None = None

    def __init__(self, email: str, access_token: str | None = None, refresh_token: str | None = None):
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

        if email:
            self.email = email
            (_, domain) = email.split("@")
            if domain in settings.allowed_domain_for_drive_folder:
                self.SCOPES.append("https://www.googleapis.com/auth/docs")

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
            access_type="offline", include_granted_scopes="false", prompt="consent", login_hint=self.email
        )
        return auth_url

    def get_credentials_from_code(self, code: str, redirect_uri: str) -> Credentials | ExternalCredentials:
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

    def get_file(self, file_id: str, mime_type: str = "") -> BytesIO:
        if not self.service or not self.credentials:
            raise ValueError("Service not initialized")

        if self.credentials.expired:
            self.credentials.refresh(Request())

        if office_mime := self.MIME_MAP.get(mime_type):
            file = (
                self.service.files()
                .get(fileId=file_id, supportsTeamDrives=True, supportsAllDrives=True, fields="exportLinks")
                .execute()
            )
            link = file.get("exportLinks", {}).get(office_mime, "")
            resp = httpx.get(link, headers={"Authorization": f"Bearer {self.credentials.token}"}, follow_redirects=True)
            return BytesIO(resp.read())

        request = self.service.files().get_media(fileId=file_id)
        file = BytesIO()
        downloader = MediaIoBaseDownload(file, request)
        done = False
        while done is False:
            _, done = downloader.next_chunk()
        _ = file.seek(0)
        return file

    def walk_drive_folder(
        self, folder_id: str, path: str, file_list: list[ImportedFile] | None = None
    ) -> list[ImportedFile]:
        if file_list is None:
            file_list = []

        if not self.service or not self.credentials:
            raise ValueError("Service not initialized")

        if self.credentials.expired:
            self.credentials.refresh(Request())

        request = self.service.files().list(
            q=f"'{folder_id}' in parents",
            includeTeamDriveItems=True,
            supportsAllDrives=True,
        )
        google_file_list = request.execute()
        logger.warning(f"got {len(google_file_list.get('files', []))} files")
        for file in google_file_list.get("files", []):
            filename = file.get("name", "")
            mime_type = file.get("mimeType", "")

            if mime_type == "application/vnd.google-apps.folder":
                file_list.extend(self.walk_drive_folder(file.get("id", ""), path + "/" + filename))
            else:
                if office_mime := GoogleDriveService.MIME_MAP.get(mime_type):
                    ext = GoogleDriveService.EXTENSION_MAP.get(office_mime, "")
                    filename += ext
                file_list.append(
                    ImportedFile(
                        file_name=filename,
                        file_path=path,
                        file_id=file.get("id", ""),
                        mime_type=mime_type,
                    )
                )
        return file_list
