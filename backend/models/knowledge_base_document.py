from datetime import datetime
from enum import Enum
from typing import List, Literal, Optional

from pydantic import BaseModel, Field


class UploadKnowledgeBaseResponse(BaseModel):
    file_path: str


class DeleteKnowledgeBaseRequest(BaseModel):
    file_path: str


class SearchKnowledgeBaseRequest(BaseModel):
    query_text: str
    n_documents: int


class KnowledgeBaseDocumentResponse(BaseModel):
    # TODO: map this to the KnowledgeBaseDocument SQLAlchemy model
    file_path: str
    id: int
    score: float
    file_name: str
    title: str
    content: str


class SearchKnowledgeBaseResponse(BaseModel):
    documents: List[KnowledgeBaseDocumentResponse]


class ListDocumentsSortBy(str, Enum):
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

    class Config:
        from_attributes = True  # Allow creating model from ORM object


class ListDocumentsResponse(BaseModel):
    documents: List[DocumentListItemResponse]
