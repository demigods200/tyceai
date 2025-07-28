import io
import logging
import mimetypes
import uuid
from copy import deepcopy
from dataclasses import asdict
from pathlib import Path
from typing import Annotated, Any, Literal

from fastapi import APIRouter, HTTPException, Query, Request, UploadFile, status
from fastapi.responses import StreamingResponse
from lxml import etree, html
from pydantic_ai import Agent, BinaryContent
from pydantic_ai.messages import (
    FinalResultEvent,
    FunctionToolCallEvent,
    FunctionToolResultEvent,
    ModelMessagesTypeAdapter,
    PartDeltaEvent,
    PartStartEvent,
    RetryPromptPart,
    TextPartDelta,
    ThinkingPartDelta,
    ToolCallPartDelta,
    ToolReturnPart,
    UserPromptPart,
)
from pydantic_core import from_json
from pypdf import PdfReader
from sqlalchemy import select
from sqlalchemy.orm import joinedload

from agent import agent
from agent.context import Dependencies
from agent.tools.edit import edit_tool
from agent.tools.search import search_tool
from db.models import Chat, ChatMessage, Message
from db.session import AsyncSessionLocal, DatabaseSession, get_db_session
from models.chat import ChatAttachmentUploadResponse, FilterParams, UpdateChatMessageRequest, UserMessage
from models.knowledge_base_document import SearchKnowledgeBaseResponse
from models.s3 import S3Folder
from services.chat_service import ChatService
from services.file_extraction_service import FileExtraction
from services.knowledge_base_service import KnowledgeBaseService
from utils.constants import MAX_PDF_ATTACHMENT_PAGES
from utils.custom_jsonpatch import CustomJsonPatch
from utils.documents import extract_images, extract_text_from_pdf
from utils.files import TyceFile
from utils.logger import CreditUsedLogger
from utils.s3 import bucket
from utils.sqlalchemy import to_jsonable_dict
from utils.streaming import sse_event
from utils.users import DBUser, SupabaseUser

"""A `chat` is a conversation between a user and Tyce AI Assistant."""


router = APIRouter(prefix="/chat", tags=["chat"], redirect_slashes=False)

logger = logging.getLogger(__name__)

format_lookup = {
    "pdf": "application/pdf",
    "txt": "text/plain",
    "csv": "text/csv",
    "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "html": "text/html",
    "md": "text/markdown",
    "xls": "application/vnd.ms-excel",
    "mp3": "audio/mpeg",
    "wav": "audio/wav",
    "flac": "audio/flac",
    "oga": "audio/ogg",
    "aiff": "audio/aiff",
    "aac": "audio/aac",
    "jpeg": "image/jpeg",
    "png": "image/png",
    "gif": "image/gif",
    "webp": "image/webp",
    "mkv": "video/x-matroska",
    "mov": "video/quicktime",
    "mp4": "video/mp4",
    "webm": "video/webm",
    "flv": "video/x-flv",
    "mpeg": "video/mpeg",
    "wmv": "video/x-ms-wmv",
    "three_gp": "video/3gpp",
}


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
        .options(joinedload(ChatMessage.chat), joinedload(ChatMessage.document))
    )
    stmt = (
        select(Message)
        .where(Message.chat_id == chat_id)
        .order_by(Message.created_at)
        .options(joinedload(Message.document))  # Re-join chat to get potentially updated chat attributes like name
    )

    result = await session.scalars(stmt)
    chat_messages = result.all()
    # if chat_messages and str(chat_messages[0].chat.user_id) != current_user.id:
    #     raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)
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
        file.file.seek(0)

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

        _ = bucket.put_object(Key=original_s3_key, Body=file_content, ContentType=original_content_type)

        processed_contents: list[bytes] | list[str] = []
        processed_extension: str = ""

        if file_ext == ".pdf":
            processed_contents: list[bytes] = await extract_images(file=file)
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
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=f"Failed to process file: {file.filename}"
        )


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

    # # Note: .tc Tyce documents are passed in HTML from the frontend, so no need to process them here
    if (
        chat_request.document_id
        and chat_request.document
        and chat_request.document.virtual_path
        and not chat_request.document.virtual_path.endswith(TyceFile.Document)
    ):
        file_extraction_service: FileExtraction = getattr(request.app.state, "file_extraction")
        kb_service = KnowledgeBaseService(file_extraction=file_extraction_service)
        async with get_db_session() as session:
            document_path, document_bytes = await kb_service.get_document_content(
                user_id=uuid.UUID(current_user.id),
                session=session,
                document_id=str(chat_request.document_id),
            )
        document_name = document_path.split("/")[-1]
        upload_file = UploadFile(file=io.BytesIO(document_bytes), filename=document_name)
        if document_path.endswith(".pdf"):
            document_context = await extract_text_from_pdf(upload_file)
        else:
            document_context = await file_extraction_service.extract_html(upload_file)

        chat_request.document_context = document_context

    stmt = (
        select(Message)
        .where(Message.chat_id == chat_id)
        .order_by(Message.created_at)
        .options(joinedload(Message.document))  # Re-join chat to get potentially updated chat attributes like name
    )

    data = await session.scalars(stmt)
    message_history: list[dict[str, Any]] = []
    for row in data.all():
        if row.kind != "request":
            message_history.append(to_jsonable_dict(row))
        for part in row.parts:
            if part.get("part-kind") == "user-prompt":
                if type(part["content"]) is str:
                    part["content"] = [part["content"]]
                if row.attachments_processed:
                    for urls in row.attachments_processed.values():
                        for url in urls:
                            _, ext = url.split(".")
                            media_type = format_lookup.get(ext, "")
                            # fill up data in history_processor
                            content = BinaryContent(data=b"", media_type=media_type, identifier=url)
                            part["content"].append(asdict(content))
        message_history.append(to_jsonable_dict(row))
    message_history_processed = ModelMessagesTypeAdapter.validate_python(message_history)

    async def message_stream():
        deps = Dependencies(
            user_id=current_user.id,
            db=AsyncSessionLocal(),
            document_context=chat_request.document_context,
            document_id=chat_request.document_id,
            document_path=chat_request.document.virtual_path if chat_request.document else None,
            inline_context=chat_request.inline_context,
        )
        result = agent.iter(chat_request.content, deps=deps, message_history=message_history_processed)
        last_message: dict[str, Any] = {}
        async with result as run:
            async for node in run:
                if agent.is_user_prompt_node(node):
                    if not node.user_prompt:
                        continue
                    part = UserPromptPart(node.user_prompt)
                    message = Message(
                        id=uuid.uuid4(),
                        kind="request",
                        parts=[to_jsonable_dict(part)],
                        chat_id=chat_id,
                        document_id=deps.document_id,
                        document_context=deps.document_context,
                        inline_context=deps.inline_context,
                        attachments=chat_request.attachments,
                        attachments_processed=chat_request.attachments_processed,
                    )
                    message_json = to_jsonable_dict(message)
                    patch = CustomJsonPatch.from_diff({}, message_json)
                    session.add(message)
                    yield sse_event(event="delta", id=str(message.id), data=patch.to_string())
                    await session.commit()
                elif agent.is_model_request_node(node):
                    message = Message(id=uuid.uuid4(), kind="response", parts=[], chat_id=chat_id)
                    async with node.stream(run.ctx) as request_stream:
                        part = None
                        async for event in request_stream:
                            match event:
                                case PartStartEvent():
                                    part = event.part
                                    message.parts.append(to_jsonable_dict(part))
                                case PartDeltaEvent():
                                    match event.delta:
                                        case TextPartDelta():
                                            assert part is not None
                                            part = event.delta.apply(part)
                                            message.parts[-1] = to_jsonable_dict(part)
                                        case ToolCallPartDelta():
                                            assert part is not None
                                            part = event.delta.apply(part)
                                            message.parts[-1] = to_jsonable_dict(part)
                                        case ThinkingPartDelta():
                                            pass
                                case FinalResultEvent():
                                    pass

                            if last_message.get("id") != str(message.id):
                                last_message = {}

                            if message.parts[-1].get("args"):
                                message.parts[-1]["args"] = from_json(
                                    message.parts[-1]["args"], allow_partial="trailing-strings"
                                )

                                if part and part.part_kind == "tool-call" and part.tool_name == edit_tool.__name__:
                                    # Modifying edit tool arguments here
                                    # adding document related details that doesn't need to be LLM-generated
                                    message.parts[-1]["args"]["document_id"] = run.ctx.deps.user_deps.document_id
                                    message.parts[-1]["args"]["document_path"] = run.ctx.deps.user_deps.document_path
                                    html_doc = None
                                    if run.ctx.deps.user_deps.document_context is not None:
                                        html_doc = html.fromstring(run.ctx.deps.user_deps.document_context)
                                    for edit in message.parts[-1]["args"].get("edits", []):
                                        node_id = edit.get("node_id")
                                        if node_id and html_doc is not None:
                                            try:
                                                node = html_doc.get_element_by_id(node_id)
                                                edit["content_to_remove"] = etree.tostring(node).decode().strip()
                                            except KeyError:
                                                pass

                            message_json = to_jsonable_dict(message)
                            patch = CustomJsonPatch.from_diff(last_message, message_json)
                            if not patch:
                                continue
                            last_message = to_jsonable_dict(message)
                            yield sse_event(event="delta", id=str(message.id), data=patch.to_string())
                    session.add(message)
                    await session.commit()
                elif agent.is_call_tools_node(node):
                    message = Message(id=uuid.uuid4(), kind="request", parts=[], chat_id=chat_id)
                    async with node.stream(run.ctx) as handle_stream:
                        async for event in handle_stream:
                            match event:
                                case FunctionToolCallEvent():
                                    pass
                                case FunctionToolResultEvent():
                                    match event.result:
                                        case ToolReturnPart():
                                            result = deepcopy(event.result)
                                            if event.result.tool_name == search_tool.__name__:
                                                assert isinstance(result.content, SearchKnowledgeBaseResponse)
                                                for doc in result.content.documents:
                                                    doc.content = ""
                                            message.parts.append(to_jsonable_dict(result))
                                        case RetryPromptPart():
                                            message.parts.append(to_jsonable_dict(event.result))

                            if last_message.get("id") != message.id:
                                last_message = {}

                            message_json = to_jsonable_dict(message)
                            patch = CustomJsonPatch.from_diff(last_message, message_json)
                            yield sse_event(event="delta", id=str(message.id), data=patch.to_string())
                            last_message = message_json.copy()
                    if message.parts:
                        session.add(message)
                        await session.commit()
                elif Agent.is_end_node(node):
                    pass
        yield sse_event(event="close")

    return StreamingResponse(message_stream(), media_type="text/event-stream")
