import logging
import mimetypes
import uuid
from pathlib import Path
from typing import Annotated, Any, Literal

import httpx
from fastapi import APIRouter, HTTPException, Query, Request, UploadFile, status
from fastapi.responses import StreamingResponse
from lxml import etree, html
from pydantic_ai.messages import (
    FinalResultEvent,
    FunctionToolCallEvent,
    FunctionToolResultEvent,
    PartDeltaEvent,
    PartStartEvent,
    RetryPromptPart,
    TextPartDelta,
    ThinkingPartDelta,
    ToolCallPartDelta,
    ToolReturnPart,
    UserPromptPart,
)
from pydantic_ai.models.openai import OpenAIChatModel, OpenAIChatModelSettings
from pydantic_ai.providers.openai import OpenAIProvider
from pydantic_core import from_json
from pypdf import PdfReader
from sqlalchemy import select
from sqlalchemy.orm import joinedload

from app.agent import agent
from app.agent.context import Dependencies
from app.agent.tools.edit import edit_tool
from app.config import settings
from app.db.models import Chat, Message
from app.db.session import AsyncSessionLocal, DatabaseSession, get_db_session
from app.models.chat import ChatAttachmentUploadResponse, FilterParams, UserMessage
from app.models.s3 import S3Folder
from app.services.chat_service import ChatService
from app.services.file_extraction_service import FileExtraction
from app.utils.constants import MAX_PDF_ATTACHMENT_PAGES
from app.utils.custom_jsonpatch import CustomJsonPatch
from app.utils.documents import compress_pdf_bytes, extract_images
from app.utils.logger import CreditUsedLogger
from app.utils.s3 import bucket
from app.utils.sqlalchemy import to_jsonable_dict
from app.utils.streaming import sse_event
from app.utils.users import DBUser, SupabaseUser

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
        select(Message)
        .where(Message.chat_id == chat_id)
        .order_by(Message.created_at)
        .options(joinedload(Message.chat), joinedload(Message.document))
        .options(joinedload(Message.document))  # Re-join chat to get potentially updated chat attributes like name
    )

    result = await session.scalars(stmt)
    chat_messages = result.all()
    if chat_messages and str(chat_messages[0].chat.user_id) != current_user.id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
    return chat_messages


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
            raise HTTPException(status_code=400, detail=f"PDFs are supported up to {MAX_PDF_ATTACHMENT_PAGES} pages.")
        _ = file.file.seek(0)

    original_s3_key = ""
    processed_s3_keys: list[str] = []
    file_ext = Path(file.filename).suffix.lower()

    file_extraction_service: FileExtraction = getattr(request.app.state, "file_extraction")

    try:
        file_content = await file.read()
        await file.seek(0)

        original_s3_key = f"{S3Folder.ATTACHMENTS_ORIGINAL.value}/{file.filename}"
        original_content_type = (
            file.content_type or mimetypes.guess_type(file.filename)[0] or "application/octet-stream"
        )

        # Compress PDF files so that it fits into OpenAI's File-Input limits of 10MB for each file
        # and 32 MB for all files combined
        upload_content = file_content
        compression_info = ""
        if file_ext == ".pdf":
            compressed_content, was_compressed, compression_msg = compress_pdf_bytes(
                file_content, file.filename, min_size_mb=3.0
            )
            upload_content = compressed_content
            compression_info = f" [{compression_msg}]"

        _ = bucket.put_object(Key=original_s3_key, Body=upload_content, ContentType=original_content_type)

        processed_contents: list[bytes] | list[str] = []
        processed_extension: str = ""

        if file_ext == ".pdf":
            processed_contents: list[bytes] = await extract_images(file=file, draw_file_path=file.filename)
            processed_extension = ".jpg"  # PDFs are converted to JPG images for chat
        else:
            processed_content: str = await file_extraction_service.extract_html(file=file)
            processed_contents.append(processed_content)
            processed_extension = ".html"

        for idx, content in enumerate(processed_contents):
            # For PDFs, we create multiple images so we need to include the index
            if file_ext == ".pdf":
                processed_s3_key = (
                    f"{S3Folder.ATTACHMENTS_EXTRACTED.value}/{file.filename}_page_{idx + 1}{processed_extension}"
                )
            else:
                processed_s3_key = f"{S3Folder.ATTACHMENTS_EXTRACTED.value}/{file.filename}{processed_extension}"
            processed_content_type = mimetypes.guess_type(f"file{processed_extension}")[0]
            if not processed_content_type:
                processed_content_type = "application/octet-stream" if isinstance(content, bytes) else "text/plain"

            try:
                _ = bucket.put_object(
                    Key=processed_s3_key,
                    Body=content,
                    ContentType=processed_content_type,
                )
                processed_s3_keys.append(processed_s3_key)
            except Exception as upload_err:
                logger.error(f"Failed to upload processed content to {processed_s3_key}: {upload_err}", exc_info=True)
                raise HTTPException(status_code=500, detail="Failed to upload processed file content")

        logger.info(
            f"Successfully uploaded {len(processed_s3_keys)} processed file(s) for {file.filename}.{compression_info}"
        )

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
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=f"Failed to process file: {file.filename}"
        )


async def _fix_orphaned_tool_calls(chat_id: str, messages_list: list[Message]) -> bool:
    """
    Find and fix orphaned tool calls from previous messages.
    Called at the start of each new message to ensure clean message history.

    Strategy:
    - edit_document_tool: Create synthetic ToolReturn (user should know it was interrupted)
    - search_tool: Remove the tool call completely (no side effects, just cleanup)

    This is a lazy repair - only fixes when it matters (next message send).
    Acts as a safety net for cases where generation was stopped but disconnect wasn't detected.

    Args:
        chat_id: The chat ID
        messages_list: Already-fetched messages to check

    Returns:
        True if any fixes were applied (caller should re-fetch messages), False otherwise
    """
    # Fast path: collect all tool calls and returns, check if any are orphaned
    all_tool_call_ids = set()
    tool_call_ids_with_returns = set()

    for message in messages_list:
        if message.kind == "response":
            for part in message.parts:
                if part.get("part_kind") == "tool-call":
                    all_tool_call_ids.add(part.get("tool_call_id"))
        elif message.kind == "request":
            for part in message.parts:
                if part.get("part_kind") == "tool-return":
                    tool_call_ids_with_returns.add(part.get("tool_call_id"))

    # Early exit if no orphaned tool calls
    if all_tool_call_ids == tool_call_ids_with_returns:
        return False

    async with AsyncSessionLocal() as session:
        # Re-fetch messages in this session to avoid detached instance issues
        stmt = select(Message).where(Message.chat_id == chat_id).order_by(Message.created_at)
        messages = await session.scalars(stmt)
        messages_list = messages.all()

        edit_tool_orphans = []
        messages_to_update = []
        messages_to_delete = []

        for message in messages_list:
            if message.kind == "response":
                clean_parts = []

                for part in message.parts:
                    if (
                        part.get("part_kind") == "tool-call"
                        and part.get("tool_call_id") not in tool_call_ids_with_returns
                    ):
                        tool_name = part.get("tool_name")
                        if tool_name == "edit_document_tool":
                            # Keep edit_document_tool orphans for synthetic return creation
                            edit_tool_orphans.append(
                                {
                                    "tool_call_id": part.get("tool_call_id"),
                                    "tool_name": tool_name,
                                }
                            )
                            # IMPORTANT: Keep the tool call in the message so OpenAI sees it before the return
                            clean_parts.append(part)
                        else:
                            # Remove other tool calls (like search_tool) completely
                            logger.info(f"Removing orphaned {tool_name} tool call {part.get('tool_call_id')}")
                            # Don't add to clean_parts (effectively removing it)
                    else:
                        clean_parts.append(part)

                # If message has no parts left after cleanup, mark for deletion
                if not clean_parts:
                    logger.info(f"Marking response message {message.id} for deletion - no valid parts after cleanup")
                    messages_to_delete.append(message)
                # If we removed any parts but still have some left, update the message
                elif len(clean_parts) != len(message.parts):
                    message.parts = clean_parts
                    messages_to_update.append(message)

        # Create synthetic ToolReturn messages for edit_document_tool orphans
        if edit_tool_orphans:
            logger.warning(
                f"Found {len(edit_tool_orphans)} orphaned edit_document_tool calls in chat {chat_id}, "
                f"creating synthetic returns"
            )

            for orphan in edit_tool_orphans:
                tool_return = ToolReturnPart(
                    tool_name=orphan["tool_name"],
                    content="Generation was interrupted. Tool call did not complete.",
                    tool_call_id=orphan["tool_call_id"],
                )

                synthetic_message = Message(
                    id=uuid.uuid4(),
                    kind="request",
                    parts=[to_jsonable_dict(tool_return)],
                    chat_id=chat_id,
                )
                session.add(synthetic_message)

        # Delete messages with no valid parts
        for message in messages_to_delete:
            await session.delete(message)

        # Commit all changes
        if edit_tool_orphans or messages_to_update or messages_to_delete:
            await session.commit()
            logger.info(
                f"Fixed orphaned tool calls: {len(edit_tool_orphans)} edit tool returns created, "
                f"{len(messages_to_update)} messages cleaned, {len(messages_to_delete)} empty messages deleted"
            )
            return True

        return False


@router.post("/{chat_id}/send")
async def send_message(
    chat_id: str,
    request: Request,
    chat_request: UserMessage,
    current_user: SupabaseUser,
    credit_used_id: CreditUsedLogger,
    mode: Literal["agent", "manual"] = "manual",
) -> StreamingResponse:
    if mode == "agent":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Agent mode is not supported.")

    chat_service = ChatService(current_user, AsyncSessionLocal, credit_used_id)
    await chat_service.delete_messages_after_timestamp(chat_id, chat_request.id)

    stmt = (
        select(Message)
        .where(Message.chat_id == chat_id)
        .order_by(Message.created_at)
        .options(joinedload(Message.document))  # Re-join chat to get potentially updated chat attributes like name
    )

    async with get_db_session() as session:
        messages = await session.scalars(stmt)
        messages = messages.all()

    messages_were_fixed = await _fix_orphaned_tool_calls(chat_id, messages)
    # Re-fetch if fixes were applied
    if messages_were_fixed:
        async with get_db_session() as session:
            messages = await session.scalars(stmt)
            messages = messages.all()

    long_attachments = await chat_service.filter_long_attachments(chat_request)

    # Search long attachments using user's query to find relevant chunks
    if long_attachments and chat_request.content:
        long_attachments_search_results = await chat_service.search_long_attachments(
            chat_request.content, long_attachments, uuid.UUID(current_user.id)
        )

    attachment_ids = [attachment.document_id for attachment in chat_request.attachments]
    message_history = await chat_service.prepare_message_history(
        messages, current_attachments=attachment_ids, long_attachments_search_results=long_attachments_search_results
    )
    context = await chat_service.prepare_context(chat_request)
    user_message = await chat_service.prepare_user_message(
        chat_request, context, chat_request.toolset_choice, long_attachments_search_results
    )
    logger.info(f"USER MESSAGE: {user_message}")
    document_context = chat_request.document_context
    document_id = chat_request.document_id
    document_path = chat_request.document.virtual_path if chat_request.document else None
    inline_context = chat_request.inline_context

    async def message_stream():
        # timeout defaults taken from openai constants
        # see <https://github.com/openai/openai-python/blob/v1.54.4/src/openai/_constants.py#L9>
        client = httpx.AsyncClient(timeout=httpx.Timeout(timeout=600, connect=5))
        async with client:
            deps = Dependencies(
                user_id=current_user.id,
                user_name=current_user.user_metadata.get("name"),
                document_id=document_id,
                document_path=document_path,
                document=html.fromstring(chat_request.document_context) if chat_request.document_context else None,
                mode=mode,
                toolset_choice=chat_request.toolset_choice,
                search_filters=chat_request.search_filters,
            )
            # providing model here with fresh client to fix "Event loop is closed" error
            # see <https://github.com/pydantic/pydantic-ai/issues/748#issuecomment-3217249148>
            # see <https://pydanticlogfire.slack.com/archives/C083V7PMHHA/p1750795419776329>
            model = OpenAIChatModel(settings.MODEL, provider=OpenAIProvider(http_client=client))
            model_settings = OpenAIChatModelSettings(
                temperature=settings.TEMPERATURE,
                seed=settings.SEED if settings.ENVIRONMENT == "local" else None,
                openai_service_tier=settings.OPENAI_SERVICE_TIER,
            )
            result = agent.iter(
                user_message, model=model, deps=deps, message_history=message_history, model_settings=model_settings
            )
            last_message: dict[str, Any] = {}  # pyright: ignore[reportExplicitAny]
            async with result as run:
                async for node in run:
                    if await request.is_disconnected():
                        # user pressed stop generation
                        break
                    if agent.is_user_prompt_node(node):
                        if not node.user_prompt:
                            continue
                        part = UserPromptPart(chat_request.content)
                        message = Message(
                            id=chat_request.id or uuid.uuid4(),
                            kind="request",
                            parts=[to_jsonable_dict(part)],
                            chat_id=chat_id,
                            document_id=document_id,
                            document_context=document_context,
                            inline_context=inline_context,
                            attachments=[
                                f"{attachment.document_id}|{attachment.virtual_path}"
                                for attachment in chat_request.attachments
                            ],
                            attachments_processed=chat_request.attachments_processed,
                            toolset_choice=chat_request.toolset_choice,
                            search_filters=chat_request.search_filters,
                        )
                        async with AsyncSessionLocal.begin() as msg_session:
                            msg_session.add(message)
                    elif agent.is_model_request_node(node):
                        message = Message(id=uuid.uuid4(), kind="response", parts=[], chat_id=chat_id)
                        async with node.stream(run.ctx) as request_stream:
                            part = None
                            async for event in request_stream:
                                if await request.is_disconnected():
                                    # user pressed stop generation
                                    break
                                match event:
                                    case PartStartEvent():
                                        part = event.part
                                        message.parts.append(to_jsonable_dict(part))
                                    case PartDeltaEvent():
                                        match event.delta:
                                            case TextPartDelta():
                                                if part is None:
                                                    raise Exception("Got PartDeltaEvent without PartStartEvent")
                                                part = event.delta.apply(part)
                                                message.parts[-1] = to_jsonable_dict(part)
                                            case ToolCallPartDelta():
                                                if part is None:
                                                    raise Exception("Got PartDeltaEvent without PartStartEvent")
                                                part = event.delta.apply(part)
                                                message.parts[-1] = to_jsonable_dict(part)
                                            case ThinkingPartDelta():
                                                if part is None:
                                                    raise Exception("Got PartDeltaEvent without PartStartEvent")
                                                part = event.delta.apply(part)
                                                message.parts[-1] = to_jsonable_dict(part)
                                    case FinalResultEvent():
                                        pass

                                if last_message.get("id") != str(message.id):
                                    last_message = {}

                                if message.parts[-1].get("args"):
                                    message.parts[-1]["args"] = from_json(
                                        message.parts[-1]["args"],  # pyright: ignore[reportAny]
                                        allow_partial="trailing-strings",
                                    )

                                    if part and part.part_kind == "tool-call" and part.tool_name == edit_tool.__name__:
                                        # Modifying edit tool arguments here
                                        # adding document related details that doesn't need to be LLM-generated
                                        html_doc = None
                                        if document_context is not None:
                                            html_doc = html.fromstring(document_context)
                                        edits = message.parts[-1]["args"].get("edits", [])  # pyright: ignore[reportAny]
                                        for edit in edits:  # pyright: ignore[reportAny]
                                            node_id: str = edit.get("node_id")  # pyright: ignore[reportAny]
                                            if node_id and html_doc is not None:
                                                try:
                                                    node = html_doc.get_element_by_id(node_id)
                                                    edit["content_to_remove"] = etree.tostring(node).decode().strip()
                                                except KeyError:
                                                    pass

                                message_json = to_jsonable_dict(message)
                                patch = CustomJsonPatch.from_diff(last_message, message_json)
                                if not patch or patch.patch[0]["op"] == "remove":
                                    continue
                                last_message = to_jsonable_dict(message)
                                yield sse_event(event="delta", id=str(message.id), data=patch.to_string())
                        async with AsyncSessionLocal.begin() as msg_session:
                            msg_session.add(message)
                    elif agent.is_call_tools_node(node):
                        message = Message(id=uuid.uuid4(), kind="request", parts=[], chat_id=chat_id)
                        async with node.stream(run.ctx) as handle_stream:
                            async for event in handle_stream:
                                if await request.is_disconnected():
                                    # user pressed stop generation
                                    break
                                match event:
                                    case FunctionToolCallEvent():
                                        pass
                                    case FunctionToolResultEvent():
                                        match event.result:
                                            case ToolReturnPart():
                                                message.parts.append(to_jsonable_dict(event.result))
                                            case RetryPromptPart():
                                                message.parts.append(to_jsonable_dict(event.result))

                                if last_message.get("id") != str(message.id):
                                    last_message = {}

                                message_json = to_jsonable_dict(message)
                                patch = CustomJsonPatch.from_diff(last_message, message_json)
                                yield sse_event(event="delta", id=str(message.id), data=patch.to_string())
                                last_message = message_json.copy()
                        if message.parts:
                            async with AsyncSessionLocal.begin() as msg_session:
                                msg_session.add(message)
                    elif agent.is_end_node(node):
                        pass
            await chat_service.generate_and_save_chat_title(chat_id=chat_id)
            yield sse_event(event="close")

    return StreamingResponse(message_stream(), media_type="text/event-stream")
