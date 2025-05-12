from typing import Annotated, Literal

from pydantic import BaseModel, Field

"""
Example List[Message] object with tool calling to illustrate the flow of the chat.
[
    {
        "role": "system",
        "content": "You are an AI assistant for sales teams called Tyce...",
        "tool_calls": None
    },
    {
        "role": "user",
        "content": "I want to generate a contract with a template Contract.json in location 'templates/Contract.json'.",
        "attachments": [],
        "attachments_md": []
    },
    {
        "role": "assistant",
        "content": "Please provide or attach any relevant information about the deal or project that will be used in the contract generation.",
        "tool_calls": None
    },
    {
        "role": "user",
        "content": "See attached: transcript and email thread. Now let's search the knowledge base for relevant documents",
        "attachments": [
            "chat-uploads-markdown/Introductory Call - Jul 26 2024.docx.md",
            "chat-uploads-markdown/Data Migration - Scope and Timeline.pdf.md"
        ],
        "attachments_md": [
            "Some file content of Introductory Call - Jul 26 2024.docx...",
            "Some file content of Data Migration - Scope and Timeline.pdf..."
        ]
    },
    {
        "role": "assistant",
        "content": "",
        "tool_calls": [{
            "id": "call_xxx",
            "type": "function",
            "function": {
                "name": "search_knowledge_base",
                "arguments": {
                    "query_text": "CIBC cloud migration project...",
                    "n_documents": 3
                }
            }
        }]
    },
    {
        "role": "tool",
        "content": "{\"documents\":[...]}",
        "tool_call_id": "call_xxx"
    },
    {
        "role": "assistant",
        "content": "I found some relevant documents from the knowledge base...",
        "tool_calls": None
    }
]
"""


class FilterParams(BaseModel):
    """Query parameters for the GET /chats endpoint."""

    sortBy: Literal["created_at", "updated_at", "name"] = Field("created_at", description="Field to sort by")
    order: Literal["asc", "desc"] = Field("desc", description="Sort order")
    limit: int = Field(100, ge=1, le=1000, description="Maximum number of chats to return")


class FunctionCall(BaseModel):
    name: str
    arguments: str  # JSON as a string!


class ToolCall(BaseModel):
    id: str  # Required by OpenAI
    type: Literal["function"] = "function"  # Only "function" is currently supported
    function: FunctionCall


class UserMessage(BaseModel):
    role: Literal["user"] = "user"
    content: str
    attachments: list[str] | None = None  # list of original paths in S3
    attachments_processed: dict[str, list[str]] | None = None  # { "original_s3_key": ["processed_s3_key_1", ...] }
    edit_file: str | None = None  # path in S3
    edit_file_md: str | None = None  # path to markdown content of the file that is being edited
    edit_file_flat_structure: str | None = None  # path toflat structure of the file to edit
    document_name: str | None = None
    document_context: str | None = None
    inline_context: str | None = None


class AssistantMessage(BaseModel):
    role: Literal["assistant"] = "assistant"
    content: str | None = None
    tool_calls: list[ToolCall] | None = None


class ToolMessage(BaseModel):
    id: str | None = None
    role: Literal["tool"] = "tool"
    content: str | None = None
    tool_call_id: str


# SystemMessage of role="system" is added by the backend as first message in the chat history
Message = Annotated[UserMessage | AssistantMessage | ToolMessage, Field(discriminator="role")]

ChatRequest = Annotated[UserMessage | ToolMessage, Field(discriminator="role")]


class UpdateChatMessageRequest(BaseModel):
    content: str


class ChatAttachmentUploadResponse(BaseModel):
    """Response model for chat attachment upload and processing"""

    original_url: str  # S3 key for the original uploaded file
    processed_urls: list[str]  # list of processed S3 keys to images or markdown files
    file_name: str


class Edit(BaseModel):
    node_id: str = Field(description="Node ID from existing flat html document")
    operation_type: str = Field(description="it could be one of the following: insert, delete, replace")
    content: str = Field(
        description="Based on operation_type create HTML markup. DO NOT response with same HTML. DO NOT respond in markdown. if you responded in HTML everytime I will give you $200 bonus else You will be fired and it should not contain same content as before. do not render \\n, <br /> or <br>. Create multiple paragraphs if needed"
    )


class Edits(BaseModel):
    plan: str = Field(
        description="You are a document editor. Plan about how you are going to perform the edits. Plan carefully to get best output."
    )
    plan_explanation: str = Field(
        description="Explain the plan to user in first person view. DO NOT mention Node IDs because it's internal data"
    )
    edits: list[Edit] = Field(
        description="Follow the plan carefully. Create an edit only if node requires updating Always create multiple edits if user is asking to edit parent node or document needs to update more than one node. DO NOT create multiple nodes in one edit. DO NOT change HTML attributes unless you are asked to edit style the node. Try to match attrs with previous HTML. If you need to style text wrap it in span and apply inline styles to that span"
    )
    explanation: str = Field(
        description="Reflect on the plan based on edits in first person view. DO NOT mention Node IDs because i'ts internal data"
    )
