from enum import Enum
from pathlib import Path

from pydantic import BaseModel, Field, field_validator

from utils.files import TyceFile


class S3Folder(str, Enum):
    CHAT_UPLOADS_ORIGINAL = "chat-uploads-original"
    CHAT_UPLOADS_MARKDOWN = "chat-uploads-markdown"
    DOCUMENTS = "documents"
    TEMPLATES = "templates"

    @classmethod
    def get_extensions(cls, folder: str) -> list[str]:
        extensions = {
            cls.CHAT_UPLOADS_ORIGINAL: [
                "pdf",
                "doc",
                "docx",
                "xls",
                "xlsx",
                "ppt",
                "pptx",
                "txt",
                "md",
                TyceFile.Document,
                TyceFile.DocumentTemplate,
            ],
            cls.CHAT_UPLOADS_MARKDOWN: ["md"],
            cls.DOCUMENTS: [
                "pdf",
                "doc",
                "docx",
                "xls",
                "xlsx",
                "ppt",
                "pptx",
                "txt",
                "md",
                "csv",
                TyceFile.Document,
                TyceFile.DocumentTemplate,
            ],
            cls.TEMPLATES: [TyceFile.Document, TyceFile.DocumentTemplate],
        }
        return extensions.get(folder, [])

    @classmethod
    def validate_extension(cls, filename: str, folder: str) -> bool:
        extension = Path(filename).suffix.lstrip(".").lower()
        allowed_extensions = cls.get_extensions(folder)
        return not allowed_extensions or extension in allowed_extensions


class PresignedUrlRequest(BaseModel):
    file_path: str
    content_type: str

    @field_validator("file_path")
    def validate_file_extensions(cls, file_path: str) -> str:
        folder = file_path.split("/")[0] if "/" in file_path else ""
        if not S3Folder.validate_extension(file_path, folder):
            allowed = S3Folder.get_extensions(folder)
            raise ValueError(
                f"File in path '{file_path}' has invalid extension for folder {folder}. "
                + f"Allowed extensions are: {', '.join(f'.{ext}' for ext in allowed)}"
            )
        return file_path


class CreateFolderRequest(BaseModel):
    name: str


class CopyFileRequest(BaseModel):
    from_: str = Field(alias="from")
    to: str
