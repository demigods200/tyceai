from typing import Annotated, Any, List, Literal, Optional, Union

from pydantic import BaseModel, Field


class ToolCall(BaseModel):
    id: str  # Required by OpenAI
    type: Literal["function"] = "function"  # Only "function" is currently supported
    function: dict[str, Any]


class UserMessage(BaseModel):
    role: Literal["user"] = "user"
    content: str
    attachments: Optional[List[str]] = None


class AssistantMessage(BaseModel):
    role: Literal["assistant"] = "assistant"
    content: Optional[str] = None
    tool_calls: Optional[List[ToolCall]] = None


class ToolMessage(BaseModel):
    role: Literal["tool"] = "tool"
    content: Optional[str] = None
    tool_call_id: str


# SystemMessage of role="system" is added by the backend as first message in the chat history
Message = Annotated[Union[UserMessage, AssistantMessage, ToolMessage], Field(discriminator="role")]


class ChatRequest(BaseModel):
    messages: List[Message]


class GenerateQuestionsRequest(BaseModel):
    template_url: str
    messages: List[Message]


class GenerateQuestionsResponse(BaseModel):
    questions: List[dict[str, Optional[str]]]  # List of dicts {"question": "<text>"}
