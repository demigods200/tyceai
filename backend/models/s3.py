from enum import Enum
from typing import List

from pydantic import BaseModel, field_validator


class S3Folder(str, Enum):
    CHAT_UPLOADS_ORIGINAL = "chat-uploads-original"
    CHAT_UPLOADS_MARKDOWN = "chat-uploads-markdown"
    KNOWLEDGE_BASE_UPLOADS = "knowledge-base-uploads"
    TEMPLATES = "templates"
    TEMPORARY = "temp"


ALLOWED_FILE_EXTENSIONS = [".doc", ".docx", ".txt", ".md", ".html", ".json", ".pdf"]


class PresignedUrlRequest(BaseModel):
    file_path: str
    content_type: str

    @field_validator("file_path")
    def validate_file_extensions(cls, file_path: str):
        ext = "." + file_path.split(".")[-1].lower() if "." in file_path else ""
        if ext not in ALLOWED_FILE_EXTENSIONS:
            raise ValueError(
                f"File in path '{file_path}' has invalid extension. Allowed extensions are: {', '.join(ALLOWED_FILE_EXTENSIONS)}"
            )
            # TODO: check folders match S3Folder structure
        return file_path


class CreateFolderRequest(BaseModel):
    name: str
