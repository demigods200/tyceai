from typing import Any, List, Literal, Optional

from pydantic import BaseModel, Field


class ToolCall(BaseModel):
    id: str  # Required by OpenAI
    type: Literal["function"] = "function"  # Only "function" is currently supported
    function: dict[str, Any]


# See OpenAI's API docs for reference
class Message(BaseModel):
    role: str  # 'user' or 'assistant' or 'tool'
    content: Optional[str] = None  # can be none when tool_calls is present
    attachments: Optional[List[str]] = Field(
        default=None, description="List of S3 URIs (s3://bucket-name/path/to/file), only present when role='user'"
    )
    tool_calls: Optional[List[ToolCall]] = None  # only present when role="assistant"
    tool_call_id: Optional[str] = None  # needed for role="tool", must match tool_call[i].id


class ChatRequest(BaseModel):
    messages: List[Message]


class GenerateQuestionsRequest(BaseModel):
    template_url: str
    messages: List[Message]


class GenerateQuestionsResponse(BaseModel):
    questions: List[dict[str, Optional[str]]]  # List of dicts {"question": "<text>"}
