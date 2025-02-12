from typing import List

from fastapi import File, UploadFile
from pydantic import BaseModel

class UploadKnowledgeBaseRequest(BaseModel):
    file: UploadFile = File(...)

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
    client_name: str
    project_name: str
    content: str


class SearchKnowledgeBaseResponse(BaseModel):
    documents: List[KnowledgeBaseDocumentResponse]
