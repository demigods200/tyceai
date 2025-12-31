from typing import Literal

from fastapi import UploadFile
from pydantic import BaseModel, Field


class CreatePromptRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=500)
    type: Literal["action", "style"] = "action"
    content: str = Field(..., max_length=10000)
    file: UploadFile | str | None = None
    filename: str | None = None  # Optional custom filename for KB files
    style_filter: list[str] | None = None
    is_context: bool = Field(default=False)


class UpdatePromptRequest(BaseModel):
    title: str | None = Field(None, min_length=1, max_length=500)
    content: str | None = Field(None, max_length=10000)
    is_context: bool | None = None
    file: UploadFile | str | None = None
    filename: str | None = None  # Optional custom filename for KB files
    style_filter: list[str] | None = None


class PromptResponse(BaseModel):
    id: str
    type: Literal["action", "style"] = "action"
    title: str
    content: str
    is_context: bool
    user_id: str
    file_ref: str | None
    style_filter: list[str] | None
    created_at: str
    updated_at: str


class ListPromptsResponse(BaseModel):
    prompts: list[PromptResponse]
    next_cursor: int | None = None
