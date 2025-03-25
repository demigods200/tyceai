import json
import logging
from collections.abc import AsyncGenerator
from typing import Literal

import boto3
from fastapi import APIRouter, HTTPException, UploadFile, status
from fastapi.responses import StreamingResponse
from openai import OpenAI
from openai.types.chat import ChatCompletionMessageParam
from sqlalchemy import select
from sqlalchemy.orm import joinedload

from config import settings
from services.document_service import DocumentService
from tools.search_knowledge import search_knowledge_base
from tools.utils import ToolCall, create_openai_tools, stream_toolcall
from utils.supabase import SupabaseUser
from db.models import Chat, ChatMessage
from db.session import DatabaseSession
from models.chat import ChatRequest, ChatAttachmentResponse, UpdateChatMessageRequest
from services.chat_service import ChatService

"""A `chat` is a conversation between a user and Tyce AI Assistant."""


router = APIRouter(prefix="/chat", tags=["chat"])

logger = logging.getLogger(__name__)


@router.get("/")
async def get_chats(session: DatabaseSession, current_user: SupabaseUser):
    stmt = select(Chat).where(Chat.user_id == current_user.id)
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
    chat = await session.get(Chat, chat_id, options=[joinedload(Chat.messages)])
    if not chat or chat.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    return chat.messages


@router.put("/{chat_id}/{message_id}")
async def update_chat_message(
    chat_id: str, message_id: str, data: UpdateChatMessageRequest, session: DatabaseSession, current_user: SupabaseUser
):
    message = await session.get(ChatMessage, message_id)
    if not message or message.chat_id == chat_id or message.chat.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    message.content = data.content
    await session.commit()
    await session.refresh(message)
    return message


@router.post("/{chat_id}/upload")
async def upload_chat_attachment(
    chat_id: str,
    file: UploadFile,
    session: DatabaseSession,
    current_user: SupabaseUser,
) -> ChatAttachmentResponse:
    chat = await session.get(Chat, chat_id)
    if not chat or chat.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)

    s3_client = boto3.client(
        "s3",
        aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
        aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
        region_name=settings.AWS_REGION,
        endpoint_url=settings.s3_endpoint,
    )

    assert file.filename is not None

    document_service = DocumentService()
    markdown_content = await document_service.convert_file_to_markdown(file)

    await file.seek(0)
    content = await file.read()

    s3_key = "/".join([current_user.id, "chat", chat_id, file.filename])
    s3_markdown_key = "/".join([current_user.id, "chat", chat_id, file.filename.rsplit(".", 1)[0] + ".md"])

    file_upload = s3_client.put_object(Bucket=settings.s3_bucket_name, Key=s3_key, Body=content)
    markdown_upload = s3_client.put_object(Bucket=settings.s3_bucket_name, Key=s3_markdown_key, Body=markdown_content)

    return ChatAttachmentResponse(
        original_url=s3_key,
        markdown_url=s3_markdown_key,
        file_name=file.filename,
    )


@router.post("/{chat_id}/send")
async def send_message(
    chat_id: str,
    chat_request: ChatRequest,
    session: DatabaseSession,
    current_user: SupabaseUser,
    mode: Literal["chat", "knowledge"] = "chat",
) -> StreamingResponse:
    chat = await session.get(Chat, chat_id, options=[joinedload(Chat.messages)])
    if not chat or chat.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    user_message = ChatMessage(
        role=chat_request.role,
        content=chat_request.content,
        attachments=chat_request.attachments,
        attachments_md=chat_request.attachments_md,
        edit_file=chat_request.edit_file,
        edit_file_md=chat_request.edit_file_md,
        edit_file_flat_structure=chat_request.edit_file_flat_structure,
        chat_id=chat_id,
    )
    chat.messages.append(user_message)
    await session.commit()

    if mode == "knowledge":
        return StreamingResponse(
            call_knowledge_tool(chat_id, user_message, current_user, session), media_type="text/event-stream"
        )

    async def event_generator() -> AsyncGenerator[str, None]:
        chat_service = ChatService(current_user)
        content, tool_calls = "", []
        try:
            async for chunk in chat_service.generate_response(messages=chat.messages.copy()):
                content += chunk
                yield json.dumps({"role": "assistant", "content": content})
        except Exception as e:
            logger.error(e, exc_info=True)
            print("error: ", e)
            yield f"data: {json.dumps({'error': str(e)})}\n\n"

        assistant_message = ChatMessage(role="assistant", content=content, tool_calls=tool_calls, chat_id=chat_id)
        session.add(assistant_message)
        await session.commit()

    return StreamingResponse(event_generator(), media_type="text/event-stream")


def call_knowledge_tool(chat_id: str, user_message: ChatMessage, current_user: SupabaseUser, session: DatabaseSession):
    async def save_to_db(tool_calls: list[ToolCall]):
        for tool_call in tool_calls:
            tool_message = ChatMessage(
                role="tool",
                name=tool_call.get("name"),
                args=tool_call.get("args"),
                content=tool_call["content"],
                chat_id=chat_id,
            )
            session.add(tool_message)
            await session.commit()

    messages: list[ChatCompletionMessageParam] = [
        {
            "role": "system",
            "content": "You are a search query preparation tool, from given user input try to craft meticulous query to search in existing documents.",
        },
        {"role": "user", "content": user_message.content},
    ]

    client = OpenAI()

    completion = client.chat.completions.create(
        model="gpt-4o",
        messages=messages,
        tools=create_openai_tools(search_knowledge_base, ignore=["user_id", "session"]),
        stream=True,
    )

    stream = stream_toolcall(completion, callback=save_to_db, user_id=current_user.id, session=session)

    return stream
