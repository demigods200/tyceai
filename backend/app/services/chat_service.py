import asyncio
import io
import logging
import uuid
from collections.abc import Sequence
from pathlib import Path
from textwrap import dedent
from typing import Any, Literal, Optional

import sentry_sdk
from deprecation import deprecated
from fastapi import HTTPException, UploadFile, status
from pydantic_ai import BinaryContent, format_as_xml
from pydantic_ai.direct import model_request
from pydantic_ai.messages import ModelMessagesTypeAdapter, ModelRequest, TextPart, UserContent
from pydantic_ai.models.openai import OpenAIResponsesModel, OpenAIResponsesModelSettings
from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker
from sqlalchemy.orm import joinedload

from app.agent.processors.fix_tool_calls import fix_tool_calls
from app.agent.tools.edit_document import edit_document_tool
from app.agent.tools.read_pdf import read_pdf_tool
from app.agent.tools.search import search_tool
from app.config import settings
from app.db.models import Chat, Chunk, KnowledgeBaseDocumentNew, Message, Prompt
from app.db.session import AsyncSessionLocal, get_db_session
from app.models.chat import UserMessage
from app.models.document import format_toc_for_llm
from app.services.file_extraction_service import FileExtraction
from app.services.knowledge_base_service import KnowledgeBaseService
from app.utils.constants import (
    ATTACHED_FOLDERS,
    CONTEXT_PROMPT,
    CURRENT_DOCUMENT,
    FOLDER_PATH,
    TOOL_USE_INSTRUCTIONS,
    USER_INSTRUCTIONS,
)
from app.utils.documents import image_bytes_to_base64_uri
from app.utils.files import TyceFile, ext_to_mime
from app.utils.s3 import bucket
from app.utils.sqlalchemy import to_jsonable_dict
from app.utils.users import SupabaseUser

logger = logging.getLogger(__name__)


class ChatService:
    def __init__(
        self,
        current_user: SupabaseUser,
        session_maker: async_sessionmaker[AsyncSession],
        credit_used_id: str,
        search_chunks_limit: int = 25,
    ):
        self.current_user = current_user
        self.session_maker = session_maker
        self.credit_used_id = credit_used_id

        self.image_detail = "high"  # Note: 'detail' param only works with OpenAI API
        self.kb_service = KnowledgeBaseService()
        self.file_extraction = FileExtraction()
        self.search_chunks_limit = search_chunks_limit

    @deprecated
    async def read_markdown_content(self, file_path: str) -> str:
        # TODO: refactor this to s3_service.py instead
        try:
            key_path = Path(file_path.lstrip("/"))
            key = str(key_path.as_posix())
            if not key.endswith(".md") and not key.endswith(".html"):
                extension = key_path.suffix.lstrip(".")
                raise ValueError(f"Unsupported file type: {extension}")

            try:
                response = bucket.Object(key).get()
                content = response["Body"].read()

                return content.decode("utf-8")
            except bucket.meta.client.exceptions.NoSuchKey:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"File not found: {key}")

        except ValueError as e:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
        except Exception as e:
            print(f"Error processing file content: {str(e)}")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=f"Failed to process file: {str(e)}"
            )

    async def _process_pdf_attachment(self, image_urls: list[str], file_path: str) -> list[dict]:
        images = []
        for idx, image_url in enumerate(image_urls):
            try:
                s3_key = image_url.lstrip("/")
                response = bucket.Object(s3_key).get()
                image_bytes = response["Body"].read()
                base64_url = image_bytes_to_base64_uri(image_bytes, draw_file_path=file_path, page_number=idx + 1)
                images.append(
                    {
                        "type": "image_url",
                        "image_url": {"url": base64_url, "detail": self.image_detail},
                    }
                )
            except Exception as e:
                logger.error(f"Failed to process image from S3 ({image_url}): {e}")
                continue
        return images

    @deprecated
    async def _get_markdown_attachment_data(self, file_url: str, attachment_processed: list[str]) -> dict:
        file_content = await self.read_markdown_content(attachment_processed[0])
        return {
            "filename": file_url.split("/")[-1],
            "content": file_content,
        }

    async def generate_and_save_chat_title(self, chat_id: str) -> None:
        """Generates a title based on the initial user and assistant messages and saves it."""
        try:
            messages_history = None
            async with self.session_maker() as session:
                chat = await session.get(
                    Chat, chat_id, options=[joinedload(Chat.messages)]
                )  # pyright: ignore[reportArgumentType]
                if not chat or chat.name:
                    return
                messages_history = await self.prepare_message_history(chat.messages, skip_attachment=True)

            # Fix orphaned tool calls (missing tool returns), handles case when user interrupted generation mid-tool-call
            messages_history = await fix_tool_calls(messages_history)

            prompt = dedent(
                """
            Based on the conversation above, generate a concise title with the following requirements:
            - Max 5 words long
            - Max 30 characters long
            - Plain Text
            - No Quotes
            - No Markdown

            MUST respond with generated title. DO NOT output anything else.
            """
            ).strip()

            messages_history.append(ModelRequest.user_text_prompt(prompt))

            model_settings = OpenAIResponsesModelSettings(
                temperature=settings.TEMPERATURE, openai_service_tier=settings.OPENAI_SERVICE_TIER
            )
            result = await model_request(
                OpenAIResponsesModel("gpt-4.1-nano"), messages_history, model_settings=model_settings
            )

            title = result.parts[0].content if isinstance(result.parts[0], TextPart) else None
            if not title:
                logger.info(f"Title generation resulted in empty string for chat_id: {chat_id}")
                return

            async with self.session_maker() as session:
                chat = await session.get(Chat, chat_id)  # pyright: ignore[reportArgumentType]
                if not chat or chat.name:
                    return
                chat.name = title
                await session.commit()
                logger.info(f"Successfully generated and saved title for chat_id {chat_id}: {title}")

        except Exception as e:
            # Don't raise an error here, failure here shouldn't break the chat flow
            logger.error(f"Failed to generate or save chat title for chat_id {chat_id}: {e}", exc_info=True)

    # TODO: Remove this function once we have migrated all the attachments to the new format
    @staticmethod
    def attachments_to_content(urls: list[str]) -> list[UserContent]:
        user_contents: Sequence[UserContent] = []
        plain_text_contents: list[dict[str, Any]] = []
        for url in urls:
            _, ext = url.rsplit(".", maxsplit=1)
            media_type = ext_to_mime.get(ext.lower())
            if not media_type:
                logger.error(f"{media_type!r} is not supported as attachments")
                _ = sentry_sdk.capture_message(f"{media_type!r} is not supported as attachments", level="warning")
                continue
            file = bucket.Object(url)
            content = file.get()
            data = content["Body"].read()
            # OpenAI / Anthropic only supports images and pdfs as BinaryContent
            # https://platform.openai.com/docs/guides/pdf-files?api-mode=responses
            # https://docs.anthropic.com/en/docs/build-with-claude/files#working-with-other-file-formats
            if media_type == "application/pdf" or media_type.startswith("image"):
                user_contents.append(BinaryContent(data=data, media_type=media_type, identifier=url))
                continue
            # So we attach rest as text part xml string
            plain_text_contents.append({"name": url, "content": data.decode()})
        if plain_text_contents:
            for content in plain_text_contents:
                user_contents.append(
                    f"""
<attachment>
    <name>{content["name"]}</name>
    <content>
        {content["content"]}
    </content>
</attachment>
                    """.strip()
                )
        return user_contents

    async def build_document_content(
        self,
        document: KnowledgeBaseDocumentNew,
        parent_tag: str = "attachment",
    ) -> UserContent | BinaryContent | None:
        """
        Get the content of a document.

        For long documents, returns summary + table of contents. The model can use
        read_pdf_tool to fetch specific pages based on the ToC.

        Args:
            document: The knowledge base document
            parent_tag: The XML parent tag (default: "attachment")

        Returns:
            The document content (full or summary), or None if unavailable
        """
        if not document.s3_key:
            return None

        if document.is_long_document and document.virtual_path.lower().endswith(".pdf"):
            async with AsyncSessionLocal() as session:
                total_pages_result = await session.execute(
                    select(func.count()).where(Chunk.knowledge_base_document_id == document.id)
                )
                total_pages = total_pages_result.scalar() or 0

            toc_text = ""
            if document.table_of_contents and total_pages > 0:
                toc_text = format_toc_for_llm(document.table_of_contents, total_pages)

            toc_section = f"\n<table_of_contents>\n{toc_text}\n</table_of_contents>" if toc_text else ""
            summary_section = f"\n<summary>{document.summary}</summary>" if document.summary else ""
            if total_pages == 0:
                note = "This document has no content (not yet ingested or empty). The read_pdf_tool cannot be used."
            elif toc_text:
                note = "This is a long document. Use read_pdf_tool with the document_id and page numbers to read specific sections."
            else:
                note = "This is a long document but the table of contents is not available. The read_pdf_tool cannot be used. Suggest to the user to wait until ingestion is complete before asking questions about it."
            return dedent(
                f"""
                <{parent_tag}>
                    <document_id>{document.id}</document_id>
                    <name>{Path(document.virtual_path).name}</name>{summary_section}{toc_section}
                    <note>{note}</note>
                </{parent_tag}>
                """
            ).strip()

        _, ext = document.s3_key.rsplit(".", maxsplit=1)
        media_type = ext_to_mime.get(ext.lower())
        if not media_type:
            logger.error(f"{media_type!r} is not supported as attachments")
            _ = sentry_sdk.capture_message(f"{media_type!r} is not supported as attachments", level="warning")
            return None
        file = bucket.Object(document.s3_key)
        content = file.get()
        data = content["Body"].read()

        if media_type == "application/pdf" or media_type.startswith("image"):
            return BinaryContent(data=data, media_type=media_type, identifier=document.s3_key)
        html_content = await FileExtraction().extract_html(
            UploadFile(file=io.BytesIO(data), filename=Path(document.virtual_path).name)
        )
        # format_as_xml escapes the html content
        return dedent(
            f"""
            <{parent_tag}>
                <document_id>{document.id}</document_id>
                <name>{Path(document.virtual_path).name}</name>
                <content>
                    {html_content}
                </content>
            </{parent_tag}>
            """
        ).strip()

    async def prepare_context(
        self,
        chat_request: UserMessage,
    ) -> UserContent:
        # Note: .tc Tyce documents are passed in HTML from the frontend, so no need to process them here
        if not (
            chat_request.document_id
            and chat_request.document
            and chat_request.document.virtual_path
            and not chat_request.document.virtual_path.endswith(TyceFile.Document)
        ):
            parts: list[str] = []
            if chat_request.document_id:
                parts.append(f"<document_id>{chat_request.document_id}</document_id>")
            if chat_request.document:
                parts.append(f"<document_path>{chat_request.document.virtual_path}</document_path>")
            parts.append(f"<content>{chat_request.document_context}</content>")
            return f"<{CURRENT_DOCUMENT.strip('<>')}>{'\n    '.join(parts)}</{CURRENT_DOCUMENT.strip('<>')}>"

        async with self.session_maker() as session:
            document = await session.get(KnowledgeBaseDocumentNew, uuid.UUID(chat_request.document_id))

        if not document:
            return chat_request.document_context or ""

        # Handle long documents - return summary + ToC, model uses read_pdf_tool to get specific pages
        if document.is_long_document:
            content = await self.build_document_content(
                document,
                parent_tag=CURRENT_DOCUMENT,
            )
            if content:
                return content

        document_path, document_bytes = await self.kb_service.get_document_content(
            user_id=uuid.UUID(self.current_user.id),
            document_id=str(chat_request.document_id),
            user_email=self.current_user.email,
        )
        if not document_bytes:
            document_bytes = b""
        document_name = document_path.split("/")[-1]
        upload_file = UploadFile(file=io.BytesIO(document_bytes), filename=document_name)
        if document_path.endswith(".pdf"):
            return BinaryContent(data=document_bytes, media_type="application/pdf")
        else:
            context = await self.file_extraction.extract_html(upload_file)
            parts: list[str] = []
            if chat_request.document_id:
                parts.append(f"<document_id>{chat_request.document_id}</document_id>")
            if chat_request.document:
                parts.append(f"<document_path>{chat_request.document.virtual_path}</document_path>")
            parts.append(f"<content>{context}</content>")
            return f"<{CURRENT_DOCUMENT.strip('<>')}>{'\n    '.join(parts)}</{CURRENT_DOCUMENT.strip('<>')}>"

    async def prepare_context_prompt(self) -> Optional[UserContent]:
        async with AsyncSessionLocal.begin() as session:
            prompts = await session.execute(
                select(Prompt).where(Prompt.user_id == uuid.UUID(self.current_user.id), Prompt.is_context)
            )
            prompts = prompts.scalars().all()
            if not prompts:
                return None
            complete_context = "\n".join(prompt.content for prompt in prompts)
            return format_as_xml(complete_context, root_tag=CONTEXT_PROMPT)

    async def prepare_user_message(
        self,
        chat_request: UserMessage,
        context: UserContent,
        toolset_choice: list[Literal["edit"]] | None = None,
    ) -> Sequence[UserContent]:
        user_contents: Sequence[UserContent] = []

        # 1. File attachments
        file_attachment_ids = [att.document_id for att in chat_request.attachments if att.type == "file"]
        if file_attachment_ids:
            async with AsyncSessionLocal.begin() as session:
                access_condition = await self.kb_service._build_access_condition(
                    session, uuid.UUID(self.current_user.id), self.current_user.email
                )
                result = await session.scalars(
                    select(KnowledgeBaseDocumentNew).where(
                        access_condition,
                        KnowledgeBaseDocumentNew.id.in_(file_attachment_ids),
                    )
                )
                documents = result.all()
                # Check if each document should use summary instead of full content
                document_parts = await asyncio.gather(
                    *[
                        self.build_document_content(
                            document,
                            "attachment",
                        )
                        for document in documents
                    ]
                )
                user_contents.extend([part for part in document_parts if part])

        # 2. Context prompts
        user_context = await self.prepare_context_prompt()
        if user_context:
            user_contents.append(user_context)

        # 3. Context (current document)
        if context:
            user_contents.append(context)

        # 4. Inline context
        if chat_request.inline_context:
            inline_context = format_as_xml(
                chat_request.inline_context,
                root_tag="selection_from_document",
            )
            user_contents.append(inline_context)

        # 5. Folder attachments with tree structure
        folder_attachment_paths = [att.virtual_path for att in chat_request.attachments if att.type == "folder"]
        if folder_attachment_paths:
            folder_contexts = []
            async with AsyncSessionLocal.begin() as session:
                for folder_path in folder_attachment_paths:
                    try:
                        folder_data = await self.kb_service.get_folder_context(
                            user_id=uuid.UUID(self.current_user.id),
                            session=session,
                            folder_path=folder_path,
                            user_email=self.current_user.email,
                            depth=2,
                            limit=50,
                        )
                        folder_xml = dedent(
                            f"""
                            <folder>
                                <path>{folder_data['path']}</path>
                                <stats>{folder_data['stats']}</stats>
                                <tree_structure>
{folder_data['tree']}
                                </tree_structure>
                            </folder>
                        """
                        ).strip()
                        folder_contexts.append(folder_xml)
                    except Exception as e:
                        logger.warning(f"Failed to get folder context for {folder_path}: {e}")
                        # Fallback to just the path if context fetching fails
                        folder_contexts.append(f"<folder><path>{folder_path}</path></folder>")

            folders_context = (
                f"<{ATTACHED_FOLDERS.strip('<>')}>\n"
                + "\n".join(folder_contexts)
                + f"\n</{ATTACHED_FOLDERS.strip('<>')}>"
            )
            user_contents.append(folders_context)

        # 6. User message
        user_contents.append(format_as_xml(chat_request.content, root_tag=USER_INSTRUCTIONS.strip("<>")))

        # 7. Tool instructions
        tool_instructions = ""
        if toolset_choice and "edit" in toolset_choice:
            # Generate mode: MUST use edit tool, don't allow search
            tool_instructions = f"You MUST do at least 1 call to the '{edit_document_tool.__name__}' tool. Call it as many times as needed to complete {USER_INSTRUCTIONS}. "
            tool_instructions += f"\nAfter you complete all '{edit_document_tool.__name__}' tool calls, you MUST only output response in markdown format, do not output in HTML even if there is HTML in the conversation."
            tool_instructions += "\nDo NOT stop before making a tool call."
        else:
            # No edit tool: agent decides whether to use search tool or respond directly
            tool_instructions = f"You MUST NOT call the '{edit_document_tool.__name__}' tool. "
            tool_instructions += "Make sure to output in markdown format only (no triple backticks to show markdown block), do not output any HTML even if I gave HTML as examples, you still need to output markdown."
            tool_instructions += f"\nIf user is asking to edit a document in '{USER_INSTRUCTIONS}', at the end of your response, suggest to user to enable 'Generate' mode to apply the changes."

        user_contents.append(format_as_xml(tool_instructions, root_tag=TOOL_USE_INSTRUCTIONS.strip("<>")))

        return user_contents

    async def prepare_message_history(
        self,
        messages: Sequence[Message],
        *,
        skip_attachment: bool = False,
    ):
        document_parts = await self.prefetch_attachments(
            messages,
            skip_attachment=skip_attachment,
        )
        message_history: list[dict[str, Any]] = []
        for row in reversed(messages):
            row_dict = to_jsonable_dict(row)
            if row.kind == "request":
                for part in row_dict.get("parts", []):
                    if part.get("part_kind") == "user-prompt":
                        if isinstance(part.get("content"), str):
                            part["content"] = [part["content"]]
                        # Backward compatibility with old attachments_processed field
                        if row.attachments_processed and not skip_attachment:
                            for key in sorted(row.attachments_processed.keys()):
                                if key.endswith(".pdf"):
                                    content = self.attachments_to_content([key])
                                    part["content"].extend(content)
                                else:
                                    urls = row.attachments_processed[key]
                                    content = self.attachments_to_content(urls)
                                    part["content"].extend(content)
                        if row.attachments and not skip_attachment:
                            for attachment in row.attachments:
                                if "|" in attachment:
                                    parts = attachment.split("|")
                                    document_id = parts[0]
                                    # Skip folder attachments (3-part format: id|path|type)
                                    # Also handle 2-part format (id|path) for backward compat - assume file
                                    att_type = parts[2] if len(parts) >= 3 else "file"
                                    if att_type == "folder":
                                        continue
                                    content = [document_parts.get(document_id)]
                                    part["content"].extend(content)

            message_history.append(row_dict)
        message_history = message_history[::-1]
        try:
            while message_history and message_history[-1]["parts"][0]["part_kind"] == "tool-call":
                message_history.pop()
        except (IndexError, KeyError):
            pass
        return ModelMessagesTypeAdapter.validate_python(message_history)

    async def prefetch_attachments(
        self,
        messages: Sequence[Message],
        *,
        skip_attachment: bool = False,
    ) -> dict[str, UserContent | None]:
        document_ids = []
        for row in reversed(messages):
            row_dict = to_jsonable_dict(row)
            # Pre-fetch all document_ids of attachments
            if row.kind == "request" and not skip_attachment:
                for part in row_dict.get("parts", []):
                    if part.get("part_kind") == "user-prompt":
                        for attachment in row.attachments:
                            # Skip attachments that are using the old format. They will be handled in attachments_processed field
                            if "|" in attachment:
                                parts = attachment.split("|")
                                # Skip folder attachments (3-part format: id|path|type)
                                # Also handle 2-part format (id|path) for backward compat - assume file
                                att_type = parts[2] if len(parts) >= 3 else "file"
                                if att_type == "folder":
                                    continue
                                document_ids.append(uuid.UUID(parts[0]))

        # Fetch s3 keys of attachments
        kb_documents = []
        if document_ids:
            async with AsyncSessionLocal.begin() as session:
                access_condition = await self.kb_service._build_access_condition(
                    session, uuid.UUID(self.current_user.id), self.current_user.email
                )
                kb_results = await session.scalars(
                    select(KnowledgeBaseDocumentNew).where(
                        access_condition,
                        KnowledgeBaseDocumentNew.id.in_(document_ids),
                    )
                )
                kb_documents = kb_results.all()

        # Check if each document should use summary instead of full content
        document_parts_list = await asyncio.gather(
            *[
                self.build_document_content(
                    document,
                    "attachment",
                )
                for document in kb_documents
            ]
        )
        # Create a map of document_id -> content
        return {str(doc.id): content for doc, content in zip(kb_documents, document_parts_list) if content}

    async def delete_messages_after_timestamp(self, chat_id: str, message_id: str) -> bool:
        """
        Delete all messages from chat chat_id after message_id inclusive. Used for re-sending past user message

        Args:
            chat_id: ID of the chat
            message_id: ID of the message
        Returns:
            bool: True if successful, False otherwise
        """
        # Get message with chat and document relationships to check ownership
        async with get_db_session() as session:
            stmt = (
                select(Message)
                .where(Message.id == message_id)
                .options(joinedload(Message.chat), joinedload(Message.document))
            )
            result = await session.scalars(stmt)
            message = result.first()

            if not message or str(message.chat_id) != chat_id:
                return False

            # Delete all messages from chat chat_id after message inclusive
            stmt = delete(Message).where(Message.chat_id == chat_id, Message.created_at >= message.created_at)
            await session.execute(stmt)
            await session.commit()

        return True
