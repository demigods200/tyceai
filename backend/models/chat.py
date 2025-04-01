from typing import Annotated, Any, List, Literal, Optional, Union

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
    attachments: Optional[List[str]] = None  # list of paths in S3
    attachments_md: Optional[List[str]] = None  # list of paths in S3 of markdowns of attachments
    edit_file: Optional[str] = None  # path in S3
    edit_file_md: Optional[str] = None  # path to markdown content of the file that is being edited
    edit_file_flat_structure: Optional[str] = None  # path toflat structure of the file to edit


class AssistantMessage(BaseModel):
    role: Literal["assistant"] = "assistant"
    content: Optional[str] = None
    tool_calls: Optional[List[ToolCall]] = None


class ToolMessage(BaseModel):
    role: Literal["tool"] = "tool"
    content: Optional[str] = None
    name: Optional[str] = None
    tool_call_id: str


# SystemMessage of role="system" is added by the backend as first message in the chat history
Message = Annotated[Union[UserMessage, AssistantMessage, ToolMessage], Field(discriminator="role")]

ChatRequest = Annotated[Union[UserMessage, ToolMessage], Field(discriminator="role")]


class UpdateChatMessageRequest(BaseModel):
    content: str


class ChatAttachmentResponse(BaseModel):
    """Response model for chat attachment upload and processing"""

    original_url: str
    markdown_url: str
    file_name: str


class Operation(BaseModel):
    content: str


class EditOperation(BaseModel):
    insert_operation: Operation
    delete_operation: Operation
    range: dict[str, int]


class RegenerateEditRequest(BaseModel):
    edit_operation: EditOperation
    previous_document_flat_structure: str
    current_document_flat_structure: str
