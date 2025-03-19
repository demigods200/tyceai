import json
import logging
from collections.abc import AsyncGenerator

from fastapi import APIRouter, HTTPException, UploadFile, status
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.orm import joinedload

from utils.supabase import SupabaseUser
from db.models import Chat, ChatMessage
from db.session import DatabaseSession
from models.chat import ChatRequest, ChatAttachmentResponse, UpdateChatMessageRequest
from services.chat_service import ChatService

"""A `chat` is a conversation between a user and Tyce AI Assistant."""


router = APIRouter(prefix="/chat", tags=["chat"])

logger = logging.getLogger(__name__)

messages: list[ChatMessage] = []

@router.get("/")
async def get_chats(session: DatabaseSession, current_user: SupabaseUser):
    stmt = select(Chat).where(Chat.user_id == current_user.id)
    chats = await session.scalars(stmt)
    return chats.all()

@router.post("/")
async def create_chat_thread(session: DatabaseSession, current_user: SupabaseUser):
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


@router.post("/{chat_id}/send")
async def send_message(
    chat_id: str, chat_request: ChatRequest, session: DatabaseSession, current_user: SupabaseUser
) -> StreamingResponse:
    chat = await session.get(Chat, chat_id, options=[joinedload(Chat.messages)])
    if not chat or chat.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    user_message = ChatMessage(role="user", content=chat_request.content, attachments=chat_request.attachments)
    chat.messages.append(user_message)
    await session.commit()

    async def event_generator() -> AsyncGenerator[str, None]:
        chat_service = ChatService()
        message = ""
        try:
            async for chunk in chat_service.generate_response(messages=chat.messages.copy()):
                # If the chunk is a string, it's content
                if isinstance(chunk, str):
                    json_chunk = json.dumps({"content": chunk})
                    message += chunk
                    yield f"data: {json_chunk}\n\n"
                # If the chunk is a dict, it's a tool call (note OpenAI format), still assistant role
                elif isinstance(chunk, dict):  # this is not streaming, it was "accumulated" into single chunk
                    json_chunk = json.dumps({"tool_calls": [chunk]})
                    yield f"data: {json_chunk}\n\n"

        except Exception as e:
            logger.error(e, exc_info=True)
            yield f"data: {json.dumps({'error': str(e)})}\n\n"

        assistant_message = ChatMessage(role="assistant", content=message, chat_id=chat.id)
        session.add(assistant_message)
        await session.commit()

        yield "data: [DONE]\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")


@router.post("/upload-attachment", response_model=ChatAttachmentResponse)
async def upload_attachment(file: UploadFile) -> ChatAttachmentResponse:
    """Upload and process a file attachment for chat.
    Handles both uploading to S3 and extracting markdown content synchronously."""

    chat_service = ChatService()
    try:
        result = await chat_service.upload_chat_attachment(file)
        return result
    except Exception as e:
        # Let the service handle specific exceptions and cleanup
        # Just pass through the HTTPException
        raise
