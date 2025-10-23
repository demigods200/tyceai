import asyncio
import io
import logging
import uuid
from collections.abc import Sequence
from pathlib import Path
from textwrap import dedent
from typing import Any, Callable

import sentry_sdk
from deprecation import deprecated
from fastapi import HTTPException, UploadFile, status
from gotrue import Literal
from jinja2 import Template
from pydantic_ai import BinaryContent, format_as_xml
from pydantic_ai.direct import model_request
from pydantic_ai.messages import ModelMessagesTypeAdapter, ModelRequest, TextPart, UserContent
from pydantic_ai.models.openai import OpenAIChatModel, OpenAIChatModelSettings
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker
from sqlalchemy.orm import joinedload

from app.config import settings
from app.db.models import Chat, ChatMessage, KnowledgeBaseDocumentNew, Message
from app.db.session import AsyncSessionLocal, get_db_session
from app.models.chat import UserMessage
from app.models.knowledge_base_document import SearchKnowledgeBaseResponse
from app.services.file_extraction_service import FileExtraction
from app.services.ingestion_service import IngestionService
from app.tools.knowledge_base import knowledge_base_tool
from app.tools.utils import ToolDefinition, function_to_tool_schema
from app.utils.documents import extract_images_from_pdf_bytes, image_bytes_to_base64_uri
from app.utils.files import TyceFile
from app.utils.s3 import bucket
from app.utils.sqlalchemy import to_jsonable_dict
from app.utils.users import SupabaseUser

logger = logging.getLogger(__name__)


class ChatService:
    ext_to_mime: dict[str, str] = {
        "tc": "application/vnd.tyce.document",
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
        "jpg": "image/jpeg",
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

    def __init__(
        self, current_user: SupabaseUser, session_maker: async_sessionmaker[AsyncSession], credit_used_id: str
    ):
        self.current_user = current_user
        self.session_maker = session_maker
        self.credit_used_id = credit_used_id

        self.tool_registry: dict[str, Callable] = {"knowledge_base_tool": knowledge_base_tool}
        self.tools: list[ToolDefinition] = [function_to_tool_schema(knowledge_base_tool, ignore=["user_id", "session"])]

        self.image_detail = "high"  # Note: 'detail' param only works with OpenAI API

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

    @deprecated
    async def enhance_messages_content_with_attachments(self, messages: list[ChatMessage]) -> list[ChatMessage]:
        prompt_template = Template(
            """
{%- if attachments %}
<attachments>
{%- for att in attachments %}
    <attachment name="{{att.filename}}">
        {{ att.content }}
    </attachment>
{%- endfor %}
</attachments>
{%- if document_context %}
<current_document id="{{document_context.id}}" path="{{document_context.filepath}}">
    {{ document_context.html_content }}
</current_document>
{%- endif %}
{%- if selection_from_document %}
<selection_from_document>
{{ selection_from_document }}
</selection_from_document>
{%- endif %}
<user_instructions>
{{ user_content }}
</user_instructions>
"""
        )

        added_context = False
        for msg in reversed(messages):
            if msg.role != "user":
                continue

            images_content = []
            attachments = []  # doesn't include PDFs which are processed as images
            document_context = None
            selection_from_document = ""

            if hasattr(msg, "attachments") and hasattr(msg, "attachments_processed") and msg.attachments:
                for file_url in msg.attachments:
                    if file_url not in msg.attachments_processed:
                        logger.error(f"File URL not found in attachments_processed: {file_url}")
                        continue
                    attachment_processed: list[str] = msg.attachments_processed.get(file_url)
                    if file_url.endswith(".pdf"):
                        filename = file_url.split("/")[-1]
                        images = await self._process_pdf_attachment(attachment_processed, filename)
                        images_content.extend(images)
                    else:
                        att = await self._get_markdown_attachment_data(file_url, attachment_processed)
                        attachments.append(att)

            if not added_context and hasattr(msg, "document_context"):
                if msg.document_context:
                    document_context = {
                        "id": msg.document_id,
                        "filepath": msg.document.virtual_path if msg.document else None,
                        "html_content": msg.document_context,
                    }
                    added_context = True

            if msg.inline_context:
                selection_from_document = msg.inline_context

            text_content = prompt_template.render(
                attachments=attachments,
                document_context=document_context,
                selection_from_document=selection_from_document,
                user_content=msg.content,
            )

            content_list = []
            if images_content:
                content_list.extend(images_content)
            content_list.append({"type": "text", "text": text_content.strip()})
            msg.content = content_list

        return messages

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

            model_settings = OpenAIChatModelSettings(
                temperature=settings.TEMPERATURE, openai_service_tier=settings.OPENAI_SERVICE_TIER
            )
            result = await model_request(
                OpenAIChatModel("gpt-4.1-mini"), messages_history, model_settings=model_settings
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

    @staticmethod
    async def build_user_message_from_kb_docs(kb_docs: SearchKnowledgeBaseResponse) -> Sequence[UserContent]:
        """Build a user message from a list of knowledge base documents, including images of PDFs."""
        user_contents: Sequence[UserContent] = []

        document_contents = []
        for doc in kb_docs.documents:
            file_path = doc.file_path
            file_name = doc.file_name or file_path.split("/")[-1]
            document_data = {"name": file_name, "document_id": doc.id, "summary": doc.summary, "chunks": doc.chunks}
            document_contents.append(document_data)

        formatted_docs = format_as_xml(document_contents, root_tag="searched_documents", item_tag="document")
        user_contents.append(formatted_docs)

        prompt = dedent(
            """
            Use these documents from <searched_documents>...</searched_documents> to answer the user's query/question. Note that the retrieved documents might be incomplete as they are searched using hybrid search RAG system that can retrieve only parts of the document (chunks). Note that chunk_index is the index of the chunk inside the document. You should also use previous messages of the conversation to get more context about the user's query/question. Note that pdf documents are passed as images and extracted text.

            Use all the markdown formatting capabilities to make the response joy to read and easy to understand. If the response is too big try to make it readable by using lists, bullet points or tables whenever possible.

            If the search results are empty or unhelpful, answer the query as well as you can with existing knowledge.

            When generating a response, you must add in-line 'Tyce Citations' (aka references) to the original documents. Tyce Citation is an inline citation that references a document. You should add citations directly after each sentence where the source information was used in. When generating citations, only use the <searched_documents>...</searched_documents> to cite and DO NOT use any attachments or previous messages of the conversation to cite.

            Use a link format ` [n](tyce://doc/<document_id>)` to cite the original document, note that 'tyce://doc' is a custom and static protocol for the frontend to handle the citation and `n` is the index of the citation starting from 1 and increasing by 1 for each citation afterwards, it's not related to the order of the source documents. Never output just `[n]`, it has to be the incrementing index/number like `[1]` or `[9]` that is non-repeating. The inline citation should appear at the end of the sentence, for example if the given fact or statement or excerpt was generated you would add the inline citation at the end of that sentence.

            <short_example_of_citations>
            The agreement incorporates the SOW and attached terms and conditions, including warranty disclaimers and liability limitations [1](tyce://doc/005a276f-e9ae-4c4b-8e24-ed393e4bc05c) [2](tyce://doc/00db80b6-bb4d-4e08-adfa-408e289a823a) [3](tyce://doc/03c21323-e556-47e8-8ab5-443cd6c10e4b).

            SOW Services: This section describes the implementation services, including an executive summary of the vendor, the value of the project, and an overview of the scope. It also details the implementation fee and payment terms [4](tyce://doc/05cd9aee-8697-4af8-815e-27195412c0a1).
            </short_example_of_citations>

            DO NOT use any HTML in your response!
            """
        ).strip()

        # DO NOT mention document_id or tag_ids anywhere else in the response except the citations.

        # When documents' html tags contain `id` attribute (in case it's a .tc document), you should add these `id`s (we call them tag_ids) of the html tags to the inline citation. Format the inline citation as ` [n](tyce://doc/<document_id>?node_ids=<tag_ids>)`. tag_ids is a list of strings separated by commas, each tag_id is a 8-character string within html tag like <h2 id=\"...\"> ... </h2>. Only include tag_ids that are relevant to the given citation! If there are no relevant tag_ids, just leave the inline citation as ` [n](tyce://doc/<document_id>)`. DO NOT include chunk_index anywhere in the inline citation!

        # You can only use tag_ids from the following tags: h, p, ul, ol, table, tr, blockquote. You CANNOT use tag_ids from the following tags: li, span, td, th."
        #         """

        user_contents.append(prompt)

        return user_contents

    # TODO: Remove this function once we have migrated all the attachments to the new format
    @staticmethod
    def attachments_to_content(urls: list[str]) -> list[UserContent]:
        user_contents: Sequence[UserContent] = []
        plain_text_contents: list[dict[str, Any]] = []
        for url in urls:
            _, ext = url.rsplit(".", maxsplit=1)
            media_type = ChatService.ext_to_mime.get(ext.lower())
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

    @staticmethod
    async def get_attachment_content(
        document: KnowledgeBaseDocumentNew, parent_tag: str = "attachment"
    ) -> UserContent | BinaryContent | None:
        if not document.s3_key:
            return None
        _, ext = document.s3_key.rsplit(".", maxsplit=1)
        media_type = ChatService.ext_to_mime.get(ext.lower())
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
            <name>{Path(document.virtual_path).name}</name>
            <content>
                {html_content}
            </content>
        </{parent_tag}>
        """
        ).strip()

    async def prepare_context(self, chat_request: UserMessage) -> UserContent:
        # Note: .tc Tyce documents are passed in HTML from the frontend, so no need to process them here
        if not (
            chat_request.document_id
            and chat_request.document
            and chat_request.document.virtual_path
            and not chat_request.document.virtual_path.endswith(TyceFile.Document)
        ):
            return chat_request.document_context or ""
        ingestion_service = IngestionService()
        async with self.session_maker() as session:
            document_path, document_bytes = await ingestion_service.get_document_content(
                user_id=uuid.UUID(self.current_user.id),
                session=session,
                document_id=str(chat_request.document_id),
            )
        if not document_bytes:
            document_bytes = b""
        document_name = document_path.split("/")[-1]
        upload_file = UploadFile(file=io.BytesIO(document_bytes), filename=document_name)
        if document_path.endswith(".pdf"):
            return BinaryContent(data=document_bytes, media_type="application/pdf")
        else:
            context = await ingestion_service.file_extraction.extract_html(upload_file)
            return format_as_xml(
                {
                    "id": chat_request.document_id,
                    "filepath": chat_request.document.virtual_path if chat_request.document else None,
                    "html_content": context,
                },
                root_tag="current_document",
            )

    async def prepare_user_message(
        self,
        chat_request: UserMessage,
        context: UserContent,
        toolset_choice: list[Literal["search", "edit"]] | None = None,
    ) -> Sequence[UserContent]:
        user_contents: Sequence[UserContent] = []
        user_contents.append(format_as_xml(chat_request.content, root_tag="user_instructions"))

        if context:
            user_contents.append(context)
        attachments = [document.document_id for document in chat_request.attachments]
        if attachments or chat_request.document_id:
            async with AsyncSessionLocal.begin() as session:
                # fetch all attachments and the current document in parallel
                all_document_ids = attachments + ([chat_request.document_id] if chat_request.document_id else [])
                documents = await session.scalars(
                    select(KnowledgeBaseDocumentNew).where(
                        KnowledgeBaseDocumentNew.user_id == uuid.UUID(self.current_user.id),
                        KnowledgeBaseDocumentNew.id.in_(all_document_ids),
                    )
                )
                document_parts = await asyncio.gather(
                    *[
                        ChatService.get_attachment_content(
                            document,
                            "attachment" if str(document.id) != chat_request.document_id else "current_document",
                        )
                        for document in documents
                    ]
                )
                user_contents.extend([part for part in document_parts if part])

        if chat_request.inline_context:
            inline_context = format_as_xml(
                chat_request.inline_context,
                root_tag="selection_from_document",
            )
            user_contents.append(inline_context)

        if toolset_choice:
            tool_instructions = ""
            for tool in toolset_choice:
                if tool == "edit":
                    tool_instructions += "You MUST do at least 1 call to the 'edit_document_tool' tool. Call it as many times as needed to complete user's request. Don't call any other tools.\n"
                else:
                    tool_instructions += f"You MUST use at least 1 call to the '{tool}' tool.\n"
            tool_instructions += "Do NOT stop before making a tool call."
            user_contents.append(format_as_xml(tool_instructions, root_tag="tool_use_instructions"))

        return user_contents

    async def prepare_message_history(self, messages: Sequence[Message], *, skip_attachment: bool = False):
        document_parts = await self.prefetch_attachments(messages, skip_attachment=skip_attachment)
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
                                    logger.info(f"content: {type(content)} {type(content[0])} {content}")
                                    part["content"].extend(content)
                                else:
                                    urls = row.attachments_processed[key]
                                    logger.info(f"content: {type(content)} {type(content[0])} {content}")
                                    content = self.attachments_to_content(urls)
                                    part["content"].extend(content)
                        if row.attachments and not skip_attachment:
                            for attachment in row.attachments:
                                if "|" in attachment:
                                    document_id = attachment.split("|")[0]
                                    content = [document_parts.get(document_id)]
                                    if content:
                                        logger.info(f"new content: {type(content)} {type(content[0])} {content}")
                                        part["content"].extend(content)
                                        logger.info(f"Added attachment content for document_id: {document_id}")
                                        logger.warning(f"No content found for document_id: {document_id}")

            message_history.append(row_dict)
        message_history = message_history[::-1]
        try:
            while message_history and message_history[-1]["parts"][0]["part_kind"] == "tool-call":
                message_history.pop()
        except (IndexError, KeyError):
            pass
        return ModelMessagesTypeAdapter.validate_python(message_history)

    async def prefetch_attachments(
        self, messages: Sequence[Message], *, skip_attachment: bool = False
    ) -> dict[str, UserContent]:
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
                                document_ids.append(uuid.UUID(attachment.split("|")[0]))

        # Fetch s3 keys of attachments
        kb_documents = []
        if document_ids:
            async with AsyncSessionLocal.begin() as session:
                kb_results = await session.scalars(
                    select(KnowledgeBaseDocumentNew).where(
                        KnowledgeBaseDocumentNew.user_id == uuid.UUID(self.current_user.id),
                        KnowledgeBaseDocumentNew.id.in_(document_ids),
                    )
                )
                kb_documents = kb_results.all()

        document_parts_list = await asyncio.gather(
            *[ChatService.get_attachment_content(document, "attachment") for document in kb_documents]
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
