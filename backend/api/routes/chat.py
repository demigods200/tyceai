import json
import logging
import mimetypes
import uuid
from collections.abc import AsyncGenerator
from pathlib import Path
from typing import Annotated, Any, Literal

import boto3
from fastapi import APIRouter, HTTPException, Query, Request, UploadFile, status
from fastapi.responses import StreamingResponse
from langchain_core.messages import AIMessage, AIMessageChunk, ToolMessage
from langchain_core.runnables.schema import EventData
from pydantic import BaseModel
from pypdf import PdfReader
from sqlalchemy import select
from sqlalchemy.orm import joinedload

from agent.agent import agent
from config import settings
from db.models import Chat, ChatMessage
from db.session import AsyncSessionLocal, DatabaseSession
from models.chat import ChatAttachmentUploadResponse, FilterParams, UpdateChatMessageRequest, UserMessage
from services.chat_service import ChatService
from services.file_extraction_service import FileExtraction
from tools.knowledge_base import knowledge_base_tool
from utils.constants import MAX_PDF_ATTACHMENT_PAGES
from utils.documents import extract_images
from utils.logger import CreditUsedLogger
from utils.streaming import Streamer
from utils.users import DBUser, SupabaseUser

"""A `chat` is a conversation between a user and Tyce AI Assistant."""


router = APIRouter(prefix="/chat", tags=["chat"], redirect_slashes=False)

logger = logging.getLogger(__name__)


@router.get("/")
async def get_chats(
    session: DatabaseSession,
    current_user: DBUser,
    params: Annotated[FilterParams, Query()],
):
    sortable_fields = ["created_at", "updated_at", "name"]
    if params.sortBy not in sortable_fields:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid sortBy field. Allowed fields are: {', '.join(sortable_fields)}",
        )

    sort_column = getattr(Chat, params.sortBy)
    sort_direction = getattr(sort_column, params.order)

    stmt = select(Chat).where(Chat.user_id == current_user.id).order_by(sort_direction()).limit(params.limit)
    chats = await session.scalars(stmt)
    return chats.all()


@router.post("/")
async def create_chat(session: DatabaseSession, current_user: SupabaseUser):
    chat = Chat(user_id=current_user.id)
    session.add(chat)
    await session.commit()
    await session.refresh(chat)
    return chat


@router.get("/{chat_id}")
async def get_chat_thread(chat_id: str, session: DatabaseSession, current_user: SupabaseUser):
    stmt = (
        select(ChatMessage)
        .where(ChatMessage.chat_id == chat_id)
        .order_by(ChatMessage.created_at)
        .options(joinedload(ChatMessage.chat))
    )
    result = await session.scalars(stmt)
    chat_messages = result.all()
    if chat_messages and str(chat_messages[0].chat.user_id) != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    return chat_messages


@router.put("/{chat_id}/{message_id}")
async def update_chat_message(
    chat_id: str,
    message_id: str,
    data: UpdateChatMessageRequest,
    session: DatabaseSession,
    current_user: SupabaseUser,
):
    message = await session.get(ChatMessage, message_id)
    if not message or message.chat_id == chat_id or message.chat.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    message.content = data.content
    await session.commit()
    await session.refresh(message)
    return message


@router.post("/upload")
async def upload_chat_attachment(
    file: UploadFile,
    current_user: SupabaseUser,
    request: Request,
) -> ChatAttachmentUploadResponse:
    if not file.filename:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Filename cannot be empty")

    if file.filename.endswith(".pdf"):
        reader = PdfReader(file.file)
        num_pages = len(reader.pages)
        if num_pages > MAX_PDF_ATTACHMENT_PAGES:
            raise HTTPException(
                status_code=400,
                detail=f"PDFs are supported up to {MAX_PDF_ATTACHMENT_PAGES} pages.",
            )
        file.file.seek(0)

    original_s3_key = ""
    processed_s3_keys: list[str] = []
    base_processed_path = f"{current_user.id}/chat/processed"
    file_ext = Path(file.filename).suffix.lower()

    file_extraction_service: FileExtraction = getattr(request.app.state, "file_extraction")

    try:
        s3_client = boto3.client(
            "s3",
            aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
            aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
            region_name=settings.AWS_REGION,
            endpoint_url=settings.s3_endpoint,
        )
    except Exception as e:
        logger.error(f"Failed to initialize S3 client: {e}", exc_info=True)
        raise HTTPException(
            status_code=500,
            detail="Internal server error initializing storage connection",
        )

    try:
        file_content = await file.read()
        await file.seek(0)

        original_s3_key = f"{current_user.id}/chat/original/{file.filename}"
        original_content_type = (
            file.content_type or mimetypes.guess_type(file.filename)[0] or "application/octet-stream"
        )

        s3_client.put_object(
            Bucket=settings.s3_bucket_name,
            Key=original_s3_key,
            Body=file_content,
            ContentType=original_content_type,
        )

        processed_contents: list[bytes] | list[str] = []
        processed_extension: str = ""

        if file_ext == ".pdf":
            processed_contents = await extract_images(file=file)
            processed_extension = ".jpg"  # PDFs are converted to JPG images for chat
        else:
            processed_contents = await file_extraction_service.extract_html(file=file)
            processed_extension = ".html"

        for content in processed_contents:
            processed_s3_key = f"{base_processed_path}/{str(uuid.uuid4())}{processed_extension}"
            processed_content_type = mimetypes.guess_type(f"file{processed_extension}")[0]
            if not processed_content_type:
                processed_content_type = "application/octet-stream" if isinstance(content, bytes) else "text/plain"

            try:
                s3_client.put_object(
                    Bucket=settings.s3_bucket_name,
                    Key=processed_s3_key,
                    Body=content,
                    ContentType=processed_content_type,
                )
                processed_s3_keys.append(processed_s3_key)
            except Exception as upload_err:
                logger.error(
                    f"Failed to upload processed content to {processed_s3_key}: {upload_err}",
                    exc_info=True,
                )
                raise HTTPException(status_code=500, detail="Failed to upload processed file content")

        logger.info(f"Successfully uploaded {len(processed_s3_keys)} processed file(s) for {file.filename}.")

        return ChatAttachmentUploadResponse(
            original_url=original_s3_key,
            processed_urls=processed_s3_keys,
            file_name=file.filename,
        )

    except HTTPException as http_exc:
        logger.error(f"HTTP error during upload/processing for {file.filename}: {http_exc.detail}")
        raise http_exc
    except Exception as e:
        logger.error(
            f"Unexpected error during upload/processing for file {file.filename}, user {current_user.id}: {e}",
            exc_info=True,
        )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to process file: {file.filename}",
        )


# @router.post("/{chat_id}/send")
# async def send_message(
#     request: Request,
#     chat_id: str,
#     chat_request: UserMessage,
#     current_user: SupabaseUser,
#     credit_used_id: CreditUsedLogger,
#     tool_choice: Literal["none", "auto", "search", "edit"] = "auto",
# ) -> StreamingResponse:
#     """
#     Handles either:
#     1. Assistant message without tool_calls -> {"content": "..."}
#     2. Tool call flow consisting of 3 steps:
#         - Assistant message with tool_calls -> {"content": "...", "tool_calls": [{"id": "...", "type": "function", "function": {"name": "...", "arguments": "..."}}]}
#         - Tool messages -> [{"role": "tool", "tool_call_id": "...", "name": "...", "content": "..."}]
#         - Assistant message w/ tool_choice="none" -> {"content": "..."}
#
#     Everything is streamed using SSE. We stream json patches whenever we get new data from LLM. It is handled by `Streamer` class.
#     """
#     chat_service = ChatService(current_user, AsyncSessionLocal, credit_used_id)
#
#     try:
#         chat_messages = await chat_service.create_user_message(chat_id, chat_request)
#     except HTTPException as e:
#         raise e
#     except Exception as e:
#         logger.error(f"Error creating user message for chat {chat_id}: {e}", exc_info=True)
#         raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to process user message")
#
#     async def event_generator() -> AsyncGenerator[list[dict[str, Any]], None]:
#         generated_messages: list[dict[str, Any]] = []
#         assistant_msg = None
#
#         messages = chat_messages.copy()
#         async for chunk in chat_service.generate_assistant_response(
#             messages=messages,
#             tool_choice=tool_choice,
#         ):
#             assistant_msg = chunk
#             yield [chunk]
#
#         if (
#             not chat_messages[0].chat.name
#             and assistant_msg
#             and (assistant_msg.get("content") or assistant_msg.get("tool_calls"))
#         ):
#             await chat_service.generate_and_save_chat_title(
#                 chat_id=chat_id, user_content=chat_request.content, assistant_message=assistant_msg.copy()
#             )
#
#         assert assistant_msg is not None
#         generated_messages.append(assistant_msg)
#
#         if assistant_msg.get("content") or assistant_msg.get("tool_calls"):
#             assistant_db_message = await chat_service.save_assistant_message(
#                 chat_id, {"content": assistant_msg.get("content"), "tool_calls": assistant_msg.get("tool_calls")}
#             )
#             messages.append(assistant_db_message)
#
#         if tool_calls := assistant_msg.get("tool_calls"):
#             tool_messages: list[dict[str, Any]] = await chat_service.generate_tool_messages(tool_calls)
#             for tool_message in tool_messages:
#                 # taking content out before sending to user and db
#                 content: str = tool_message.pop("content")
#
#                 # modify tool content to only contain file_paths to reduce context length of conversation
#                 is_search_tool = tool_calls[0]["function"]["name"] == knowledge_base_tool.__name__
#                 if is_search_tool:
#                     tool_message["content"] = json.dumps(
#                         list(map(lambda doc: doc["file_path"], json.loads(content)["documents"]))
#                     )
#                     generated_messages.append(tool_message)
#                 else:
#                     generated_messages.append(tool_message)
#
#                 yield generated_messages
#
#                 tool_db_message = await chat_service.save_tool_message(chat_id, tool_message)
#                 messages.append(tool_db_message)
#
#                 if is_search_tool:
#                     user_message = await chat_service.build_user_message_from_kb_docs(
#                         kb_docs=json.loads(content)["documents"],
#                     )
#                     messages.append(user_message)
#
#                 # separate assistant message for each tool_call
#                 generated_messages.append(None)
#                 async for chunk in chat_service.generate_assistant_response(messages=messages, tool_choice="none"):
#                     generated_messages[-1] = chunk
#                     yield generated_messages
#
#                 assistant_content = generated_messages[-1].get("content")
#                 await chat_service.save_assistant_message(chat_id, {"content": assistant_content})
#
#     return StreamingResponse(Streamer(request).stream_obj(event_generator()), media_type="text/event-stream")


@router.post("/{chat_id}/send")
async def send_message(
    request: Request,
    chat_id: str,
    chat_request: UserMessage,
    current_user: SupabaseUser,
    credit_used_id: CreditUsedLogger,
    session: DatabaseSession,
    tool_choice: Literal["none", "auto", "search", "edit"] = "auto",
) -> StreamingResponse:
    """
    Handles either:
    1. Assistant message without tool_calls -> {"content": "..."}
    2. Tool call flow consisting of 3 steps:
        - Assistant message with tool_calls -> {"content": "...", "tool_calls": [{"id": "...", "type": "function", "function": {"name": "...", "arguments": "..."}}]}
        - Tool messages -> [{"role": "tool", "tool_call_id": "...", "name": "...", "content": "..."}]
        - Assistant message w/ tool_choice="none" -> {"content": "..."}

    Everything is streamed using SSE. We stream json patches whenever we get new data from LLM. It is handled by `Streamer` class.
    """
    chat_service = ChatService(current_user, AsyncSessionLocal, credit_used_id)

    try:
        chat_messages = await chat_service.create_user_message(chat_id, chat_request)
    except HTTPException as e:
        raise e
    except Exception as e:
        logger.error(f"Error creating user message for chat {chat_id}: {e}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to process user message",
        )

    async def event_generator() -> AsyncGenerator[list[dict[str, Any]], None]:
        messages = await chat_service.enhance_messages_content_with_attachments(chat_messages)
        formatted_messages = chat_service.format_messages_for_langchain(messages)
        response = agent.astream_events(
            {
                "user_id": current_user.id,
                "session": session,
                "messages": formatted_messages,
            },
            include_types=["chat_model", "tool"],
            config={"configurable": {"thread_id": chat_id}, "recursion_limit": 100},
        )
        first = True
        async for event in response:
            data: EventData = event["data"]
            event_name = event.get("event")
            if event_name == "on_chat_model_stream":
                chunk = data.get("chunk")
                assert isinstance(chunk, AIMessageChunk)
                if first:
                    gathered = chunk
                    first = False
                else:
                    gathered = gathered + chunk
                yield [
                    {
                        "id": gathered.id.removeprefix("run--"),
                        "role": "assistant",
                        "content": gathered.content,
                        "tool_calls": list(
                            map(
                                lambda x: {
                                    "function": {
                                        "id": x["id"],
                                        "type": x["type"],
                                        "name": x["name"],
                                        "arguments": x["args"],
                                    }
                                },
                                gathered.tool_calls,
                            )
                        ),
                    }
                ]
            elif event_name == "on_chat_model_end":
                first = True
                assistant = data.get("output")
                assert isinstance(assistant, AIMessage)
                _ = await chat_service.save_assistant_message(
                    chat_id,
                    {
                        "content": assistant.content,
                        "tool_calls": list(
                            map(
                                lambda x: {
                                    "function": {
                                        "id": x["id"],
                                        "type": x["type"],
                                        "name": x["name"],
                                        "arguments": x["args"],
                                    }
                                },
                                assistant.tool_calls,
                            )
                        ),
                    },
                )
            elif event_name == "on_tool_end":
                first = True
                tool = data.get("output")
                assert isinstance(tool, ToolMessage)

                if tool.name == "knowledge_base_tool":
                    tool.content = json.dumps(
                        list(
                            map(
                                lambda doc: doc["file_path"],
                                json.loads(tool.content)["documents"],
                            )
                        )
                    )

                yield [
                    {
                        "id": tool.id,
                        "role": "tool",
                        "name": tool.name,
                        "tool_call_id": tool.tool_call_id,
                        "content": tool.content,
                    }
                ]

                _ = await chat_service.save_tool_message(
                    chat_id,
                    {
                        "id": tool.id,
                        "content": tool.content,
                        "name": tool.name,
                        "tool_call_id": tool.tool_call_id,
                    },
                )

    return StreamingResponse(Streamer(request).stream_obj(event_generator()), media_type="text/event-stream")
