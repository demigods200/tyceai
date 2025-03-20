import json
import logging
from collections.abc import AsyncGenerator

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy import insert, select
from sqlalchemy.orm import joinedload

from utils.supabase import SupabaseUser
from db.models import Chat, ChatMessage
from db.session import DatabaseSession
from models.chat import ChatRequest
from services.chat_service import ChatService

"""A `chat` is a conversation between a user and Tyce AI Assistant."""


router = APIRouter(prefix="/chat", tags=["chat"])

logger = logging.getLogger(__name__)

messages: list[ChatMessage] = []

@router.post("/")
async def create_chat(session: DatabaseSession, current_user: SupabaseUser):
    chat = Chat(user_id=current_user.id)
    session.add(chat)
    await session.commit()
    await session.refresh(chat)
    return chat


@router.get("/{chat_id}")
async def get_chat(chat_id: str, session: DatabaseSession, current_user: SupabaseUser):
    stmt = select(Chat).where(Chat.id == chat_id, Chat.user_id == current_user.id).options(joinedload(Chat.messages)).limit(1)
    chat = await session.scalar(stmt)
    if not chat:
        raise HTTPException(status_code=404, detail="Chat not found")
    return chat.messages


@router.post("/{chat_id}/send")
async def send_message(
    chat_id: str, chat_request: ChatRequest, session: DatabaseSession, current_user: SupabaseUser
) -> StreamingResponse:
    stmt = insert(ChatMessage).values(
        role=chat_request.role,
        content=chat_request.content,
        attachments=chat_request.attachments,
        attachments_md=chat_request.attachments_md,
        edit_file=chat_request.edit_file,
        edit_file_md=chat_request.edit_file_md,
        edit_file_flat_structure=chat_request.edit_file_flat_structure,
        chat_id=chat_id)
    _ = await session.execute(stmt)
    await session.commit()

    stmt = select(ChatMessage).where(ChatMessage.chat_id == chat_id).order_by(ChatMessage.created_at)
    messages = await session.scalars(stmt)

    async def event_generator() -> AsyncGenerator[str, None]:
        chat_service = ChatService(current_user)
        content, tool_calls = "", []
        try:
            all_messages = list(messages.all())
            async for chunk in chat_service.generate_response(messages=all_messages):
                # If the chunk is a string, it's content
                if isinstance(chunk, str):
                    json_chunk = json.dumps({"content": chunk})
                    content += chunk
                    yield f"data: {json_chunk}\n\n"
                # If the chunk is a dict, it's a tool call (note OpenAI format), still assistant role
                elif isinstance(chunk, dict):  # this is not streaming, it was "accumulated" into single chunk
                    json_chunk = json.dumps({"tool_calls": [chunk]})
                    tool_calls.append(chunk)
                    yield f"data: {json_chunk}\n\n"

        except Exception as e:
            logger.error(e, exc_info=True)
            print("error: ", e)
            yield f"data: {json.dumps({'error': str(e)})}\n\n"

        stmt = insert(ChatMessage).values(role="assistant", content=content, tool_calls=tool_calls, chat_id=chat_id)
        _ = await session.execute(stmt)
        await session.commit()

        yield "data: [DONE]\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")
