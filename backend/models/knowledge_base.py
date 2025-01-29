from typing import List

from pydantic import BaseModel


class SearchKnowledgeBaseRequest(BaseModel):
    query_text: str
    n_documents: int


class KnowledgeBaseDocumentResponse(BaseModel):
    # TODO: map this to the KnowledgeBaseDocument SQLAlchemy model
    id: int
    score: float
    file_name: str
    title: str
    client_name: str
    project_name: str


class SearchKnowledgeBaseResponse(BaseModel):
    documents: List[KnowledgeBaseDocumentResponse]
