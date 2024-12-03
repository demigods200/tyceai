from enum import Enum
from typing import List

from pydantic import BaseModel, field_validator


class S3Folder(str, Enum):
    CHAT_UPLOADS = "chat-uploads"
    KNOWLEDGE_BASE_UPLOADS = "knowledge-base-uploads"
    PROFILE_PICTURES = "profile-pictures"
    TEMPLATES = "templates"
    TEMPORARY = "temp"


ALLOWED_FILE_EXTENSIONS = [".doc", ".docx", ".txt", ".md", ".html"]


class PresignedUrlRequest(BaseModel):
    file_names: List[str]
    content_types: List[str]
    folder_type: S3Folder

    @field_validator("file_names")
    def validate_file_extensions(cls, file_names):
        for file_name in file_names:
            ext = "." + file_name.split(".")[-1].lower() if "." in file_name else ""
            if ext not in ALLOWED_FILE_EXTENSIONS:
                raise ValueError(
                    f"File {file_name} has invalid extension. Allowed extensions are: {', '.join(ALLOWED_FILE_EXTENSIONS)}"
                )
        return file_names
