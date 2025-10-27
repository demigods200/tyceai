from datetime import datetime
from enum import Enum
from pathlib import Path
from uuid import UUID

from pydantic import BaseModel
from pydantic.alias_generators import to_camel

from app.utils.files import TyceFile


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
    ATTACHMENTS = "attachments"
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


class Document(BaseModel):
    model_config = {"alias_generator": to_camel, "serialize_by_alias": True, "validate_by_alias": False}

    id: str | UUID
    key: str
    url: str | None = None
    virtual_path: str
    is_folder: bool
    created_at: datetime | None = None
    updated_at: datetime | None = None
