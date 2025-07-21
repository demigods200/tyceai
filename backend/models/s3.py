from enum import Enum
from pathlib import Path

from pydantic import BaseModel, Field, field_validator

from utils.files import TyceFile


class S3Folder(str, Enum):
    """
    S3 Bucket Structure:
    1 local localstack bucket and 2 buckets in S3 (for dev and prod environments).

    tyce-<environment>/
        ├── documents/
        │   ├── <document_id>
        │   └── <document_id>
        ├── attachments-original/
        │   ├── <attachment_name>.<ext>    # implemented right now!
        │   └── <attachment_id>            # to be implemented later!
        ├── attachments-extracted/
        │   ├── <attachment_name>.{md,html,jpg}       # implemented right now!
        │   └── <attachment_id>.{md,html,jpg}         # to be implemented later!
        └── misc/
            └── onboarding/
    """

    DOCUMENTS = "documents"
    ATTACHMENTS_ORIGINAL = "attachments-original"
    ATTACHMENTS_EXTRACTED = "attachments-extracted"
    MISC = "misc"

    @classmethod
    def get_extensions(cls, folder: str) -> list[str]:
        extensions = {
            cls.ATTACHMENTS_ORIGINAL: [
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
            ],
            cls.ATTACHMENTS_EXTRACTED: ["md"],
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
            ],
            cls.MISC: [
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
            ],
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
