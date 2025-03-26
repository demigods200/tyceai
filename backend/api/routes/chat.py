import json
import logging
from collections.abc import AsyncGenerator
from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.orm import joinedload

from db.models import Chat, ChatMessage
from db.session import DatabaseSession
from models.chat import EditOperation, RegenerateEditRequest, ToolCall, UpdateChatMessageRequest, UserMessage
from services.chat_service import ChatService
from utils.supabase import SupabaseUser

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


@router.post("/{chat_id}/send")
async def send_message(
    chat_id: str,
    chat_request: UserMessage,
    session: DatabaseSession,
    current_user: SupabaseUser,
    tool_choice: Literal["none", "auto", "search", "edit"] = "auto",
) -> StreamingResponse:
    """
    Handles either:
    1. Assistant message without tool_calls -> {"content": "..."}
    2. Tool call flow consisting of 3 steps:
        - Assistant message with tool_calls -> {"content": "...", "tool_calls": [{"id": "...", "type": "function", "function": {"name": "...", "arguments": "..."}}]}
        - Tool messages -> [{"role": "tool", "tool_call_id": "...", "name": "...", "content": "..."}]
        - Assistant message w/ tool_choice="none" -> {"content": "..."}

    tool_calls and tool_messages are not streamed, they are accumulated and sent in a single chunk.
    This is because the frontend could render tool_calls and tool_messages as components.
    """
    chat_service = ChatService(current_user, session)
    chat = await chat_service.create_user_message(chat_id, chat_request)
    DELIMITER = "#$%TYCE%$#"

    async def event_generator() -> AsyncGenerator[str, None]:
        assistant_content, tool_calls = "", None  # part of assistant message

        try:
            messages = chat.messages.copy()
            async for chunk in chat_service.generate_assistant_response(
                messages=messages,
                tool_choice=tool_choice,
            ):
                # If the chunk is a string, it's markdown content w/o tool_calls
                if isinstance(chunk, str):
                    assistant_content += chunk
                    yield json.dumps({"role": "assistant", "content": chunk}) + DELIMITER
                # If the chunk is a list, it's assitant message's tool_calls
                elif isinstance(chunk, list):
                    tool_calls = chunk
                    yield json.dumps({"role": "assistant", "tool_calls": tool_calls}) + DELIMITER

            if assistant_content or tool_calls:
                assistant_db_message = await chat_service.save_assistant_message(
                    chat_id, {"content": assistant_content, "tool_calls": tool_calls}
                )
                messages.append(assistant_db_message)

            if tool_calls:
                tool_messages: list[dict[str, Any]] = await chat_service.generate_tool_messages(tool_calls)
                yield json.dumps(tool_messages) + DELIMITER
                for tool_message in tool_messages:
                    tool_db_message = await chat_service.save_tool_message(chat_id, tool_message)
                    messages.append(tool_db_message)

                # Note, we are generating only 1 assistant response for all tool_messages
                # Alternatively, we could generate an assistant response for each tool_message
                assistant_content = ""
                async for chunk in chat_service.generate_assistant_response(messages=messages, tool_choice="none"):
                    if isinstance(chunk, str):
                        assistant_content += chunk
                        yield json.dumps({"role": "assistant", "content": chunk}) + DELIMITER

                await chat_service.save_assistant_message(chat_id, {"content": assistant_content})

        except Exception as e:
            logger.error(e, exc_info=True)
            print("error: ", e, flush=True)
            yield f"data: {json.dumps({'error': str(e)})}\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")


def update_edit_operation(
    edit_operation: EditOperation, previous_document_flat_structure: str, current_document_flat_structure: str
) -> EditOperation:
    return edit_operation


@router.post("/regenerate-edit")
async def regenerate_edit(
    request: RegenerateEditRequest,
    session: DatabaseSession,
    current_user: SupabaseUser,
) -> EditOperation:
    """
    Re-generates the edit operation to ensure it's compatible with the current document state.
    Returns the updated edit operation arguments.
    """
    try:
        new_edit_operation = update_edit_operation(
            request.edit_operation, request.previous_document_flat_structure, request.current_document_flat_structure
        )

        return new_edit_operation

    except Exception as e:
        logger.error(f"Error applying edit: {str(e)}", exc_info=True)
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail="Failed to apply edit")
