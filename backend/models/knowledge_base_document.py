from datetime import datetime
from enum import Enum
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field


class UploadKnowledgeBaseResponse(BaseModel):
    file_path: str


class UploadKnowledgeBaseResponseV2(BaseModel):
    document_id: str
    file_path: str


class DeleteKnowledgeBaseRequest(BaseModel):
    file_path: str


class SearchKnowledgeBaseRequest(BaseModel):
    query_text: str
    max_num_documents: int


class KnowledgeBaseDocumentResponse(BaseModel):
    # TODO: map this to the KnowledgeBaseDocument SQLAlchemy model
    file_path: str
    id: int
    score: float
    file_name: str
    content: str


class KnowledgeBaseDocumentResponseV2(BaseModel):
    file_path: str
    id: str
    score: float
    file_name: str
    content: str


class SearchKnowledgeBaseResponse(BaseModel):
    documents: list[KnowledgeBaseDocumentResponse]


class SearchKnowledgeBaseResponseV2(BaseModel):
    documents: list[KnowledgeBaseDocumentResponseV2]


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
    """Represents a single document in a list response."""

    file_path: str
    file_name: str
    updated_at: datetime
    created_at: datetime
    last_opened_at: datetime

    class Config:
        from_attributes = True  # Allow creating model from ORM object


class DocumentListItemResponseV2(BaseModel):
    """Represents a single document in a list response for v2 API."""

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


class ListDocumentsResponse(BaseModel):
    documents: list[DocumentListItemResponse]


class ListDocumentsResponseV2(BaseModel):
    documents: list[DocumentListItemResponseV2]


class RenameDocumentRequest(BaseModel):
    old_key: str = Field(..., description="The current full S3 key of the document (e.g., 'documents/report_v1.tc').")
    new_key: str = Field(
        ..., description="The desired new full S3 key for the document (e.g., 'documents/report_v2.tc')."
    )
    is_folder: bool = Field(default=False, description="Whether the item being renamed is a folder.")


class DownloadDocumentRequest(BaseModel):
    keys: list[str]


class DownloadDocumentRequestV2(BaseModel):
    document_ids: list[str] = Field(..., description="List of document IDs to download")


class CreateFolderRequestV2(BaseModel):
    path: str = Field(..., description="Full path of the folder to create (e.g., 'documents/reports/Q1_2024')")


class CreateFolderResponseV2(BaseModel):
    folder_id: str
    virtual_path: str


class RenameDocumentRequestV2(BaseModel):
    document_id: str = Field(..., description="The UUID of the document to rename")
    new_virtual_path: str = Field(
        ..., description="The new virtual path for the document (e.g., 'reports/report_v2.docx')"
    )


class RenameDocumentResponseV2(BaseModel):
    document_id: str
    new_virtual_path: str


class ListByPathRequest(BaseModel):
    path: str = Field(..., description="The folder path to list (e.g., 'documents' or 'documents/reports')")
    include_folders: bool = Field(default=True, description="Whether to include folders in the results")


class ListByPathItemResponse(BaseModel):
    name: str
    path: str
    uploadDate: str | None  # ISO string or None for folders, this is last updated date actually
    size: int
    isFolder: bool
    isIngested: bool | None  # True/False for files, None for folders


class ListByPathResponse(BaseModel):
    """Response model for the list-by-path endpoint."""

    documents: list[ListByPathItemResponse]
