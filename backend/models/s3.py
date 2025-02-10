from enum import Enum
from typing import List

from pydantic import BaseModel, field_validator


class S3Folder(str, Enum):
    CHAT_UPLOADS = "chat-uploads"
    KNOWLEDGE_BASE_UPLOADS = "knowledge-base-uploads"
    PROFILE_PICTURES = "profile-pictures"
    TEMPLATES = "templates"
    TEMPORARY = "temp"


ALLOWED_FILE_EXTENSIONS = [".doc", ".docx", ".txt", ".md", ".html", ".json"]


class PresignedUrlRequest(BaseModel):
    file_paths: List[str]
    content_types: List[str]

    @field_validator("file_paths")
    def validate_file_extensions(cls, file_paths):
        for file_path in file_paths:
            ext = "." + file_path.split(".")[-1].lower() if "." in file_path else ""
            if ext not in ALLOWED_FILE_EXTENSIONS:
                raise ValueError(
                    f"File in path '{file_path}' has invalid extension. Allowed extensions are: {', '.join(ALLOWED_FILE_EXTENSIONS)}"
                )
            # TODO: check folders match S3Folder structure
        return file_paths


class CreateFolderRequest(BaseModel):
    name: str
