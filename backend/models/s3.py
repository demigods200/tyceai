from enum import Enum

from pydantic import BaseModel, field_validator


class S3Folder(str, Enum):
    CHAT_UPLOADS_ORIGINAL = "chat-uploads-original"
    CHAT_UPLOADS_MARKDOWN = "chat-uploads-markdown"
    DOCUMENTS = "documents"
    KNOWLEDGE_BASE_UPLOADS = "knowledge-base-uploads"
    TEMPLATES = "templates"

    @classmethod
    def get_extensions(cls, folder: str) -> list[str]:
        extensions = {
            cls.CHAT_UPLOADS_ORIGINAL: ["doc", "docx", "txt", "md", "pdf"],
            cls.CHAT_UPLOADS_MARKDOWN: ["md"],
            cls.DOCUMENTS: ["md", "pdf", "docx", "pptx", "tyce"],
            cls.KNOWLEDGE_BASE_UPLOADS: ["md", "pdf", "docx", "pptx", "tyce"],
            cls.TEMPLATES: ["tyce"],
        }
        return extensions.get(folder, [])

    @classmethod
    def validate_extension(cls, filename: str, folder: str) -> bool:
        extension = filename.split(".")[-1].lower() if "." in filename else ""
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
                f"Allowed extensions are: {', '.join(f'.{ext}' for ext in allowed)}"
            )
        return file_path


class CreateFolderRequest(BaseModel):
    name: str
