from typing import Any, List

from pydantic import BaseModel


class SearchKnowledgeBaseRequest(BaseModel):
    query_text: str
    n_documents: int


class SearchKnowledgeBaseResponse(BaseModel):
    documents: List[dict[str, Any]]
