from datetime import datetime
from enum import Enum
from typing import Literal, Optional

from pydantic import BaseModel, Field


class UploadKnowledgeBaseResponse(BaseModel):
    document_id: str
    file_path: str


class SearchKnowledgeBaseRequest(BaseModel):
    query_text: str
    max_num_documents: int
    path_prefixes: list[str] = Field(default_factory=list)


class KnowledgeBaseDocumentResponse(BaseModel):
    file_path: str
    id: str
    score: float  # this is MAX score of max-scoring chunk in that document
    file_name: str
    summary: str
    chunks: list[str]


class SearchKnowledgeBaseResponse(BaseModel):
    documents: list[KnowledgeBaseDocumentResponse]


class RankedDocuments(BaseModel):
    final_document_ids: list[str] = Field(
        ...,
        description="The ids of the documents that are relevant to the user's query. They must be sorted by relevance to the user's query, the most relevant document must be in the beginning of the list and least relevant in the end.",
    )


class ListDocumentsSortBy(str, Enum):
    LAST_OPENED_AT = "last_opened_at"
    UPDATED_AT = "updated_at"
    CREATED_AT = "created_at"
    FILE_NAME = "file_name"


class OrderDirection(str, Enum):
    ASC = "asc"
    DESC = "desc"


class DocumentListItemResponse(BaseModel):
    id: str  # UUID as string
    virtual_path: str
    file_name: str  # if folder then the name of the folder
    is_folder: bool
    ingestion_status: Literal["pending", "ingesting", "failed", "success"] | None  # None for folders
    updated_at: datetime
    created_at: datetime
    last_opened_at: datetime | None

    class Config:
        from_attributes = True  # Allow creating model from ORM object


class BulkDocumentOperationRequest(BaseModel):
    operation: Literal["delete"]
    document_ids: list[str]


class ListDocumentsResponse(BaseModel):
    documents: list["FileResponse"]


class DownloadDocumentRequest(BaseModel):
    document_ids: list[str] = Field(..., description="List of document IDs to download")


class CreateFolderRequest(BaseModel):
    path: str = Field(..., description="Full path of the folder to create (e.g., 'documents/reports/Q1_2024')")
    recursive: bool = Field(False, description="If True, creates all parent folders if they don't exist")


class CreateBulkFolderRequest(BaseModel):
    paths: list[str]


class CreateFolderResponse(BaseModel):
    folder_id: str
    virtual_path: str


class FailedPath(BaseModel):
    path: str
    reason: str


class CreateBulkFolderResponse(BaseModel):
    paths: list[str]
    failed_paths: list[FailedPath]


class RenameDocumentRequest(BaseModel):
    document_id: str = Field(..., description="The UUID of the document to rename")
    new_virtual_path: str = Field(
        ..., description="The new virtual path for the document (e.g., 'reports/report_v2.docx')"
    )


class RenameDocumentResponse(BaseModel):
    document_id: str
    new_virtual_path: str


class CopyDocumentRequest(BaseModel):
    new_name: str | None = Field(None, description="Optional custom name for the copied document")


class FileResponse(BaseModel):
    id: str  # UUID str for files and folders
    name: str
    path: str
    size: int
    isFolder: bool
    isIngested: bool | None  # True/False for files, None for folders
    createdAt: datetime | None  # ISO string or None for folders, this is last updated date actually
    updatedAt: datetime | None
    lastOpenedAt: datetime | None


class ListByPathResponse(BaseModel):
    """Response model for the list-by-path endpoint."""

    documents: list[FileResponse]


class PresignedUploadRequest(BaseModel):
    """Request model for getting a presigned upload URL."""

    document_id: Optional[str] = Field(None, description="The UUID of the document")
    path: str = Field(..., description="The folder path where the file will be uploaded")
    filename: str = Field(..., description="The name of the file to upload")
    content_type: str = Field(..., description="The MIME type of the file")


class PresignedUploadResponse(BaseModel):
    """Response model for presigned upload URL."""

    document_id: str = Field(..., description="The UUID of the document")
    upload_url: str = Field(..., description="The presigned URL for uploading the file")
    s3_key: str = Field(..., description="The S3 key where the file will be stored")
    expires_in: int = Field(..., description="Number of seconds until the URL expires")


class CreateDocumentFromS3Request(BaseModel):
    """Request model for creating a document entry after S3 upload."""

    document_id: str = Field(..., description="The UUID of the document")
    s3_key: str = Field(..., description="The S3 key of the uploaded file")
    path: str = Field(..., description="The folder path where the file was uploaded")
    filename: str = Field(..., description="The name of the file")
