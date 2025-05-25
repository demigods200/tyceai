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


content_prompt = """
- Always generate relevant HTML content based on operation_type.
- You can fill up templates and Document. You always return entire filled up document.
- If you think template is poorly formatted use the guidelines to format it properly.
- DO NOT generate empty paragraph tags
- DO NOT output poorly formatted content.
- DO NOT generate empty tags or tags without content.
- You can use following style attributes in HTML markup:

  | Style Attr    | Default         | Minimum |
  | ------------- | --------------- | ------- |
  | line-height   | 1.38            | 1.2     |
  | margin-top    | 10pt            | -       |
  | margin-bottom | 10pt            | -       |
  | text-align    | left            | -       |
  | color         | #000000         | -       |
  | font-size     | 12pt            | -       |
  | font-family   | Times New Roman | -       |

- DO NOT put quotes around font-family
- Identify the style of surrounding content and generate same styles it.
- NEVER create tags without attributes. Always use default attributes.
- DO NOT create new styles attributes.
- Here are the rules for allowed attributes for tags:

  | Tag                    | Attrs            | Style                                              |
  | ---------------------- | ---------------- | -------------------------------------------------- |
  | p                      | N/A              | line-height, margin-top, margin-bottom, text-align |
  | h1, h2, h3, h4, h5, h6 | N/A              | line-height, margin-top, margin-bottom, text-align |
  | span                   | N/A              | color, font-size, font-family                      |
  | table                  | width            | N/A                                                |
  | tr                     | N/A              | N/A                                                |
  | td                     | colspan, rowspan | N/A                                                |

- Only use span tags to change color, font-size and font-family. DO NOT assign these attrs to any other tags
- If you are changing a paragraph inside list item, use list item as node id and include list item in generation
"""


class Edit(BaseModel):
    node_id: str = Field(description="Node ID from existing flat html document")
    operation_type: str = Field(description="it could be one of the following: insert, delete, replace")
    content: str = Field(description=content_prompt)


class Edits(BaseModel):
    plan: str = Field(
        description="You are a document editor. Plan about how you are going to perform the edits. Plan carefully to get best output."
    )
    plan_explanation: str = Field(
        description="Tell the user what you are going to do. DO NOT mention anything about Node IDs or HTML because it's internal data"
    )
    edits: list[Edit] = Field(
        description="You will Follow the plan carefully. If you have to add/update multiple nodes, paragraph, or block create separate edits for each. Create an edit only if node requires updating Always create multiple edits if user is asking to edit parent node or document needs to update more than one node. DO NOT create multiple nodes in one edit. Follow the document_context structure while creating edits. Each node can only have one content"
    )
    explanation: str = Field(
        description="Reflect on the plan based on edits in first person view. DO NOT mention Node IDs because it's internal data"
    )
