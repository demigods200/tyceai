import asyncio
import io
import logging
import uuid
from collections.abc import Sequence
from pathlib import Path
from textwrap import dedent
from typing import Any, Callable, Literal, Optional

import sentry_sdk
from deprecation import deprecated
from fastapi import HTTPException, UploadFile, status
from pydantic_ai import BinaryContent, format_as_xml
from pydantic_ai.direct import model_request
from pydantic_ai.messages import ModelMessagesTypeAdapter, ModelRequest, TextPart, UserContent
from pydantic_ai.models.openai import OpenAIChatModel, OpenAIChatModelSettings
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker
from sqlalchemy.orm import joinedload

from app.agent.tools.search import search_tool
from app.agent.toolsets.document.edit_document import edit_document_tool
from app.config import settings
from app.db.models import Chat, KnowledgeBaseDocumentNew, Message, Prompt
from app.db.session import AsyncSessionLocal, get_db_session
from app.models.chat import UserMessage
from app.models.knowledge_base_document import KnowledgeBaseDocumentResponse, SearchKnowledgeBaseResponse
from app.services.file_extraction_service import FileExtraction
from app.services.ingestion_service import IngestionService
from app.services.knowledge_base_service import KnowledgeBaseService
from app.tools.knowledge_base import knowledge_base_tool
from app.tools.utils import ToolDefinition, function_to_tool_schema
from app.utils.constants import (
    CONTEXT_PROMPT,
    CURRENT_DOCUMENT,
    INGESTION_MODEL_REQUEST_CONCURRENCY_LIMIT,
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
    ):
        self.current_user = current_user
        self.session_maker = session_maker
        self.credit_used_id = credit_used_id

        self.tool_registry: dict[str, Callable] = {"knowledge_base_tool": knowledge_base_tool}
        self.tools: list[ToolDefinition] = [function_to_tool_schema(knowledge_base_tool, ignore=["user_id", "session"])]

        self.image_detail = "high"  # Note: 'detail' param only works with OpenAI API

        self.kb_service = KnowledgeBaseService()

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
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail=f"File not found: {key}",
                )

        except ValueError as e:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
        except Exception as e:
            print(f"Error processing file content: {str(e)}")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to process file: {str(e)}",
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
                temperature=settings.TEMPERATURE,
                openai_service_tier=settings.OPENAI_SERVICE_TIER,
            )
            result = await model_request(
                OpenAIChatModel("gpt-4.1-mini"),
                messages_history,
                model_settings=model_settings,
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
            logger.error(
                f"Failed to generate or save chat title for chat_id {chat_id}: {e}",
                exc_info=True,
            )

    @staticmethod
    async def build_user_message_from_kb_docs(
        kb_docs: SearchKnowledgeBaseResponse,
    ) -> Sequence[UserContent]:
        """Build a user message from a list of knowledge base documents, including images of PDFs."""
        user_contents: Sequence[UserContent] = []

        document_contents = []
        for doc in kb_docs.documents:
            file_path = doc.file_path
            file_name = doc.file_name or file_path.split("/")[-1]
            document_data = {
                "name": file_name,
                "document_id": doc.id,
                "summary": doc.summary,
                "chunks": doc.chunks,
            }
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

    @staticmethod
    def _extract_chunk_indices(chunks: list[str]) -> list[int]:
        """
        Extract chunk indices from XML-formatted chunk strings.

        Args:
            chunks: List of XML strings containing <chunk_index>...</chunk_index> tags

        Returns:
            List of unique chunk indices (integers), sorted
        """
        import re

        chunk_indices = []
        for chunk in chunks:
            # Match <chunk_index>N</chunk_index> pattern
            match = re.search(r"<chunk_index>(\d+)</chunk_index>", chunk)
            if match:
                chunk_indices.append(int(match.group(1)))

        # Return unique, sorted indices
        return sorted(set(chunk_indices))

    async def get_attachment_content(
        self,
        document: KnowledgeBaseDocumentNew,
        parent_tag: str = "attachment",
        search_results: list[KnowledgeBaseDocumentResponse] | None = None,
    ) -> UserContent | BinaryContent | None:
        """
        Get the content of an attachment.

        Args:
            document: The knowledge base document
            parent_tag: The XML parent tag (default: "attachment")
            search_results: Optional search results to use for long documents

        Returns:
            The attachment content (full or summary), or None if unavailable
        """
        if not document.s3_key:
            return None

        # If no search results were found for a long document, default to passing whole file
        if document.is_long_document and search_results:
            doc_id = str(document.id)
            search_doc = next((doc for doc in search_results if doc.id == doc_id), None)
            if search_doc:
                # For PDFs extract pages and return as BinaryContent
                if document.s3_key.endswith(".pdf"):
                    page_indices = ChatService._extract_chunk_indices(search_doc.chunks)
                    if page_indices:
                        pdf_bytes = await self.kb_service.extract_pdf_pages(document.s3_key, page_indices)
                        if pdf_bytes:
                            logger.info(
                                f"Returning PDF subset for document {document.id} "
                                f"with {len(page_indices)} pages (page_indices: {page_indices})"
                            )
                            return BinaryContent(
                                data=pdf_bytes,
                                media_type="application/pdf",
                                identifier=document.s3_key,
                            )

                # For non-PDFs or if PDF extraction failed, return XML with summary + chunks
                chunks_text = "\n".join(search_doc.chunks)
                return dedent(
                    f"""
                    <{parent_tag}>
                        <document_id>{document.id}</document_id>
                        <name>{Path(document.virtual_path).name}</name>
                        <summary>{search_doc.summary or document.summary or ""}</summary>
                        <relevant_chunks>
                            {chunks_text}
                        </relevant_chunks>
                        <note>Showing most relevant chunks based on your query</note>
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

    async def prepare_long_attachment_search(
        self, chat_request: UserMessage
    ) -> list[KnowledgeBaseDocumentResponse] | None:
        """
        Filter long attachments and search them using the user's query to find relevant chunks.

        Args:
            chat_request: The user message containing attachments
            user_id: User ID for the search
            char_threshold: Character count threshold for determining "long" attachments

        Returns:
            Search results containing relevant chunks, or None if no long attachments
        """
        if not chat_request.attachments or not chat_request.content:
            return None

        attachment_ids = [uuid.UUID(attachment.document_id) for attachment in chat_request.attachments]
        async with self.session_maker() as session:
            documents = await session.scalars(
                select(KnowledgeBaseDocumentNew).where(
                    KnowledgeBaseDocumentNew.user_id == uuid.UUID(self.current_user.id),
                    KnowledgeBaseDocumentNew.id.in_(attachment_ids),
                )
            )
            documents_list = documents.all()

        long_attachments = [
            Attachment(documentId=str(document.id), virtual_path=document.virtual_path)
            for document in documents_list
            if document.is_long_document
        ]

        if not long_attachments:
            return None

        path_prefixes = [attachment.virtual_path for attachment in long_attachments]

        async with AsyncSessionLocal.begin() as session:
            search_request = SearchKnowledgeBaseRequest(
                query_text=chat_request.content,
                path_prefixes=path_prefixes,
                max_num_documents=len(long_attachments),
            )
            search_results = await self.kb_service.search_documents(
                uuid.UUID(self.current_user.id), session, search_request
            )

        logger.info(
            f"Searched {len(long_attachments)} long attachments with query '{chat_request.content[:50]}...', "
            f"found {len(search_results.documents)} documents with relevant chunks"
        )

        return search_results.documents

    async def prepare_context(self, chat_request: UserMessage) -> UserContent:
        # Note: .tc Tyce documents are passed in HTML from the frontend, so no need to process them here
        if not (
            chat_request.document_id
            and chat_request.document
            and chat_request.document.virtual_path
            and not chat_request.document.virtual_path.endswith(TyceFile.Document)
        ):
            return chat_request.document_context or ""
        semaphore = asyncio.Semaphore(INGESTION_MODEL_REQUEST_CONCURRENCY_LIMIT)
        ingestion_service = IngestionService(semaphore)
        async with self.session_maker() as session:
            (
                document_path,
                document_bytes,
            ) = await ingestion_service.get_document_content(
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
                root_tag=CURRENT_DOCUMENT,
            )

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
        toolset_choice: list[Literal["search", "edit"]] | None = None,
        long_attachments_search_results: list[KnowledgeBaseDocumentResponse] | None = None,
    ) -> Sequence[UserContent]:
        user_contents: Sequence[UserContent] = []

        # 1. Attachments
        attachments = [document.document_id for document in chat_request.attachments]
        if attachments:
            async with AsyncSessionLocal.begin() as session:
                # fetch all attachments and the current document in parallel
                all_document_ids = attachments
                documents = await session.scalars(
                    select(KnowledgeBaseDocumentNew).where(
                        KnowledgeBaseDocumentNew.user_id == uuid.UUID(self.current_user.id),
                        KnowledgeBaseDocumentNew.id.in_(all_document_ids),
                    )
                )
                # Check if each document should use summary instead of full content
                document_parts = await asyncio.gather(
                    *[
                        self.get_attachment_content(
                            document,
                            "attachment",
                            search_results=long_attachments_search_results,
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

        # 5. User message
        user_contents.append(format_as_xml(chat_request.content, root_tag=USER_INSTRUCTIONS.strip("<>")))

        # 6. Tool instructions
        tool_instructions = ""
        if toolset_choice:
            for toolset in toolset_choice:
                if toolset == "edit":
                    tool_instructions += f"You MUST do at least 1 call to the '{edit_document_tool.__name__}' tool. Call it as many times as needed to complete {USER_INSTRUCTIONS}. Don't call any other tools."
                    tool_instructions += f"After you complete all '{edit_document_tool.__name__}' tool calls, you MUST only output response in markdown format, do not output in HTML even if there is HTML in the conversation.\n"
                elif toolset == "search":
                    tool_instructions += f"You MUST use at least 1 call to the '{search_tool.__name__}' tool. Don't call any other tools.\n"
            tool_instructions += "Do NOT stop before making a tool call."
        else:
            # Empty list: user explicitly selected no tools
            tool_instructions = "You must not call any tools under any circumstances! Make sure to output in markdown format only (no triple backticks to show markdown block), do not output any HTML even if I gave HTML as examples, you still need to output markdown."
            tool_instructions += f"\nIf user is asking to edit a document in '{USER_INSTRUCTIONS}', at the end of your response, suggest to user to enable 'Generate' mode to apply the changes."

        user_contents.append(format_as_xml(tool_instructions, root_tag=TOOL_USE_INSTRUCTIONS.strip("<>")))

        return user_contents

    async def prepare_message_history(
        self,
        messages: Sequence[Message],
        *,
        skip_attachment: bool = False,
        long_attachments_search_results: list[KnowledgeBaseDocumentResponse] | None = None,
    ):
        document_parts = await self.prefetch_attachments(
            messages,
            skip_attachment=skip_attachment,
            long_attachments_search_results=long_attachments_search_results,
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
                                    document_id = attachment.split("|")[0]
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
        long_attachments_search_results: list[KnowledgeBaseDocumentResponse] | None = None,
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

        # Check if each document should use summary instead of full content
        document_parts_list = await asyncio.gather(
            *[
                self.get_attachment_content(
                    document,
                    "attachment",
                    search_results=long_attachments_search_results,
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
