from typing import Any, List

from pydantic import BaseModel


class IngestKnowledgeBaseRequest(BaseModel):
    s3_folder_path: str  # url to the S3 folder containing only file documents, no subfolders


class IngestKnowledgeBaseResponse(BaseModel):
    document_ids: list[str]


class SearchKnowledgeBaseRequest(BaseModel):
    query_text: str
    n_documents: int


class SearchKnowledgeBaseResponse(BaseModel):
    documents: List[dict[str, Any]]
