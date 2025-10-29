from typing import Literal

from pydantic import BaseModel, Field


class CreatePromptRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=500)
    content: str = Field(..., max_length=10000)
    is_global: bool = Field(default=False)


class UpdatePromptRequest(BaseModel):
    title: str | None = Field(None, min_length=1, max_length=500)
    content: str | None = Field(None, max_length=10000)
    is_global: bool | None = None


class PromptResponse(BaseModel):
    id: int
    title: str
    content: str
    is_global: bool
    user_id: str
    created_at: str
    updated_at: str


class ListPromptsResponse(BaseModel):
    prompts: list[PromptResponse]
    next_cursor: int | None = None


class QueryParams(BaseModel):
    is_global: bool | None = Field(None, description="Filter by global status")
    q: str | None = Field(None, description="Search query for title/content")
    limit: int = Field(50, ge=1, le=500, description="Maximum number of prompts to return")
    cursor: int | None = Field(None, description="Cursor for pagination")
    sort: Literal["updated", "alpha"] = Field("updated", description="Sort by updated or alphabetically")
    order: Literal["asc", "desc"] = Field("desc", description="Sort order")
