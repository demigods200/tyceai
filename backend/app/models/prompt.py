from typing import Literal

from pydantic import BaseModel, Field


class CreatePromptRequest(BaseModel):
    title: str = Field(..., min_length=1, max_length=500)
    type: Literal["action", "style"] = "action"
    content: str = Field(..., max_length=10000)
    is_context: bool = Field(default=False)


class UpdatePromptRequest(BaseModel):
    title: str | None = Field(None, min_length=1, max_length=500)
    content: str | None = Field(None, max_length=10000)
    is_context: bool | None = None


class PromptResponse(BaseModel):
    id: str
    title: str
    content: str
    is_context: bool
    user_id: str
    created_at: str
    updated_at: str


class ListPromptsResponse(BaseModel):
    prompts: list[PromptResponse]
    next_cursor: int | None = None
