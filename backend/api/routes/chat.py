import json
import logging
from collections.abc import AsyncGenerator
from typing import Any, Literal

from fastapi import APIRouter, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.orm import joinedload

from db.models import Chat, ChatMessage
from db.session import DatabaseSession
from models.chat import UpdateChatMessageRequest, UserMessage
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
    chat_messages = await chat_service.create_user_message(chat_id, chat_request)
    DELIMITER = "#$%TYCE%$#"

    async def event_generator() -> AsyncGenerator[str, None]:
        generated_messages = []
        assistant_msg = None

        try:
            messages = chat_messages.copy()
            async for chunk in chat_service.generate_assistant_response(
                messages=messages,
                tool_choice=tool_choice,
            ):
                assistant_msg = chunk
                yield json.dumps([chunk]) + DELIMITER

            generated_messages.append(assistant_msg)

            if assistant_msg.get("content") or assistant_msg.get("tool_calls"):
                assistant_db_message = await chat_service.save_assistant_message(
                    chat_id, {"content": assistant_msg.get("content"), "tool_calls": assistant_msg.get("tool_calls")}
                )
                messages.append(assistant_db_message)

            if tool_calls := assistant_msg.get("tool_calls"):
                logger.warning(tool_calls)
                tool_messages: list[dict[str, Any]] = await chat_service.generate_tool_messages(tool_calls)
                for idx, tool_message in enumerate(tool_messages):

                    # taking content out before sending to user and db
                    content = tool_message.pop("content")
                    generated_messages.append(tool_message)

                    yield json.dumps(generated_messages) + DELIMITER

                    logger.warning(tool_message)
                    tool_db_message = await chat_service.save_tool_message(chat_id, tool_message)

                    # putting content back for assistant message context
                    logger.warning("updating here ===")
                    tool_db_message.content = content
                    logger.warning("appending here ===")
                    messages.append(tool_db_message)

                    # separate assistant message for each tool_call
                    generated_messages.append(None)
                    async for chunk in chat_service.generate_assistant_response(messages=messages, tool_choice="none"):
                        generated_messages[-1] = chunk
                        yield json.dumps(generated_messages) + DELIMITER

                    assistant_content = generated_messages[-1].get("content")
                    await chat_service.save_assistant_message(chat_id, {"content": assistant_content})

        except Exception as e:
            logger.error(e, exc_info=True)
            print("error: ", e, flush=True)
            yield f"data: {json.dumps({'error': str(e)})}\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")


# def call_generate_tool(
#     chat_id: str, chat_messages: list[ChatMessage], current_user: SupabaseUser, session: DatabaseSession
# ):
#     async def save_to_db(tool_calls: list[ToolCall]):
#         s3_client = boto3.client(
#             "s3",
#             aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
#             aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
#             region_name=settings.AWS_REGION,
#             endpoint_url=settings.s3_endpoint,
#         )
#         for tool_call in tool_calls:
#             document_id = datetime.now(timezone.utc).strftime("%Y-%m-%d:%H-%M-%S")
#             document_url = f"{current_user.id}/documents/{document_id}.tyce"
#             _ = s3_client.put_object(
#                 Bucket=settings.s3_bucket_name,
#                 Key=document_url,
#                 Body=tool_call["content"],
#                 ContentType="application/json",
#             )
#             tool_message = ChatMessage(
#                 role="tool",
#                 name=tool_call.get("name"),
#                 args=tool_call.get("args"),
#                 content=document_url,
#                 chat_id=chat_id,
#             )
#             session.add(tool_message)
#             await session.commit()
#
#     messages = format_messages(
#         system_prompt="You are a document prompt preparation tool, from user messages try to craft meticulous detailed prompt to create beautiful document.",
#         messages=chat_messages,
#     )
#
#     client = OpenAI()
#
#     completion = client.chat.completions.create(
#         model="gpt-4o",
#         messages=messages,
#         tools=create_openai_tools(generate_document_tool, ignore=["user_id", "session"]),
#         stream=True,
#         tool_choice="required",
#     )
#
#     stream = stream_toolcall(completion, callback=save_to_db, user_id=current_user.id)
#
#     return stream
