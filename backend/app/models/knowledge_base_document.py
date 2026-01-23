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


class SearchedDocument(BaseModel):
    """A document from search results with the schema that lives in context window of AI Agent."""

    document_index: int
    name: str
    document_id: str
    path: str
    summary: str
    chunks: list[str]


class SearchedDocumentsResult(BaseModel):
    """Search results formatted for the AI agent, matches <searched_documents> in system prompt."""

    searched_documents: list[SearchedDocument]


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
    MOST_RECENT = "most_recent"


class OrderDirection(str, Enum):
    ASC = "asc"
    DESC = "desc"


class KBVirtualPath(str, Enum):
    """
    Virtual knowledge base folder paths (database only, not in S3)

    These paths exist only in the virtual_path column of knowledge_base_document_new.
    Files are stored flat in S3 (documents/<uuid>.<ext>) regardless of virtual path.

    Access control:
    - DOCUMENTS: Personal files (organization_id = NULL)
    - SHARED_DRIVES: Organization shared files (organization_id = org UUID)
    """

    DOCUMENTS = "documents"
    SHARED_DRIVES = "shared-drives"
    ATTACHMENTS = "attachments"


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
    has_more: bool = Field(..., description="Whether there are more documents to fetch")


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
    size: int | None  # None for folders or files without size data
    isFolder: bool
    ingestionStatus: Literal["pending", "ingesting", "failed", "success"] | None  # None for folders
    createdAt: datetime | None  # ISO string or None for folders, this is last updated date actually
    updatedAt: datetime | None
    lastOpenedAt: datetime | None
    isLongDocument: bool = False


class ListByPathResponse(BaseModel):
    """Response model for the list-by-path endpoint."""

    documents: list[FileResponse]


class PresignedUploadRequest(BaseModel):
    document_id: Optional[str] = Field(None, description="The UUID of the document")
    path: str = Field(..., description="The folder path where the file will be uploaded")
    filename: str = Field(..., description="The name of the file to upload")
    content_type: str = Field(..., description="The MIME type of the file")
    destination: Optional[Literal["documents", "attachments"]] = Field(
        default="documents", description="The destination of the document"
    )


class PresignedUploadResponse(BaseModel):
    document_id: str = Field(..., description="The UUID of the document")
    upload_url: str = Field(..., description="The presigned URL for uploading the file")
    expires_in: int = Field(..., description="Number of seconds until the URL expires")


class CreateDocumentFromS3Request(BaseModel):
    document_id: str = Field(..., description="The UUID of the document")
    path: str = Field(..., description="The folder path where the file was uploaded")
    filename: str = Field(..., description="The name of the file")
    destination: Optional[Literal["documents", "attachments"]] = Field(
        default="documents", description="The destination of the document"
    )
