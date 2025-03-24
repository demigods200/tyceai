from datetime import datetime, timezone
import json
import logging
from collections.abc import AsyncGenerator
from typing import Literal

import boto3
from fastapi import APIRouter, HTTPException, status
from fastapi.responses import StreamingResponse
from openai import OpenAI
from sqlalchemy import select
from sqlalchemy.orm import joinedload

from config import settings
from tools.generate_document import generate_document_tool
from tools.knowledge_base import knowledge_base_tool
from tools.utils import ToolCall, create_openai_tools, stream_toolcall
from utils.openai import format_messages
from utils.supabase import SupabaseUser
from db.models import Chat, ChatMessage
from db.session import DatabaseSession
from models.chat import ChatRequest, UpdateChatMessageRequest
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
    stmt = (
        select(ChatMessage)
        .where(ChatMessage.chat_id == chat_id)
        .order_by(ChatMessage.created_at)
        .options(joinedload(ChatMessage.chat))
    )
    result = await session.scalars(stmt)
    chat_messages = result.all()
    if chat_messages and chat_messages[0].chat.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    return chat_messages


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


@router.post("/{chat_id}/send")
async def send_message(
    chat_id: str,
    chat_request: ChatRequest,
    session: DatabaseSession,
    current_user: SupabaseUser,
    mode: Literal["chat", "knowledge", "generate"] = "chat",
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
            call_knowledge_tool(chat_id, chat.messages, current_user, session), media_type="text/event-stream"
        )
    if mode == "generate":
        return StreamingResponse(
            call_generate_tool(chat_id, chat.messages, current_user, session), media_type="text/event-stream"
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


def call_knowledge_tool(
    chat_id: str, chat_messages: list[ChatMessage], current_user: SupabaseUser, session: DatabaseSession
):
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

    messages = format_messages(
        system_prompt="You are a search query preparation tool, from given user input try to craft meticulous query to search in existing documents.",
        messages=chat_messages,
    )

    client = OpenAI()

    completion = client.chat.completions.create(
        model="gpt-4o",
        messages=messages,
        tools=create_openai_tools(knowledge_base_tool, ignore=["user_id", "session"]),
        stream=True,
        tool_choice="required",
    )

    stream = stream_toolcall(completion, callback=save_to_db, user_id=current_user.id, session=session)

    return stream


def call_generate_tool(
    chat_id: str, chat_messages: list[ChatMessage], current_user: SupabaseUser, session: DatabaseSession
):
    async def save_to_db(tool_calls: list[ToolCall]):
        s3_client = boto3.client(
            "s3",
            aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
            aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
            region_name=settings.AWS_REGION,
            endpoint_url=settings.s3_endpoint,
        )
        for tool_call in tool_calls:
            document_id = datetime.now(timezone.utc).strftime("%Y-%m-%d:%H-%M-%S")
            document_url = f"{current_user.id}/documents/{document_id}.tyce"
            _ = s3_client.put_object(
                Bucket=settings.s3_bucket_name,
                Key=document_url,
                Body=tool_call["content"],
                ContentType="application/json",
            )
            tool_message = ChatMessage(
                role="tool",
                name=tool_call.get("name"),
                args=tool_call.get("args"),
                content=document_url,
                chat_id=chat_id,
            )
            session.add(tool_message)
            await session.commit()

    messages = format_messages(
        system_prompt="You are a document prompt preparation tool, from user messages try to craft meticulous detailed prompt to create beautiful document.",
        messages=chat_messages,
    )

    client = OpenAI()

    completion = client.chat.completions.create(
        model="gpt-4o",
        messages=messages,
        tools=create_openai_tools(generate_document_tool, ignore=["user_id", "session"]),
        stream=True,
        tool_choice="required",
    )

    stream = stream_toolcall(completion, callback=save_to_db, user_id=current_user.id)

    return stream
