import io
import json
import logging
import uuid
from collections.abc import AsyncGenerator, Sequence
from dataclasses import asdict
from pathlib import Path
from textwrap import dedent
from typing import Any, Callable, Literal
from uuid import uuid4

import instructor
import litellm
import sentry_sdk
from fastapi import HTTPException, UploadFile, status
from jinja2 import Template
from litellm import CustomStreamWrapper, acompletion
from lxml import etree, html
from openai.types.chat import ChatCompletionMessageParam
from pydantic_ai import BinaryContent, format_as_xml
from pydantic_ai.direct import model_request
from pydantic_ai.messages import ModelMessagesTypeAdapter, ModelRequest, TextPart, UserContent
from pydantic_ai.models.openai import OpenAIResponsesModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker
from sqlalchemy.orm import joinedload

from app.config import settings
from app.db.models import Chat, ChatMessage, Message, UsagePurpose
from app.models.chat import ChatRequest, Edits, ToolMessage, UserMessage
from app.models.knowledge_base_document import SearchKnowledgeBaseResponse
from app.services.knowledge_base_service import KnowledgeBaseService
from app.tools.knowledge_base import knowledge_base_tool
from app.tools.utils import ToolDefinition, function_to_tool_schema
from app.utils.constants import DEFAULT_DOCUMENT_PATH, NEW_DOCUMENT_ID
from app.utils.documents import image_bytes_to_base64_uri
from app.utils.files import TyceFile
from app.utils.logger import TokenUsageLogger
from app.utils.s3 import bucket
from app.utils.sqlalchemy import to_jsonable_dict
from app.utils.users import SupabaseUser

logger = logging.getLogger(__name__)

EDIT_SYS_PROMPT = """
- You will be given a task to create or update document content.
- You are detail-oriented and very precise editor. DO NOT miss any styling detail from given document_context.
- DO NOT generate text without tag. Always wrap text in some tag.
- You don't repeat your mistakes, If you user re-requests something that means previous response was wrong.
- Think thoroughly before creating edits for the document.
- DO NOT omit any detail from given documents. Make sure the document you generate is thorough and matches user's requested style
- If user gives you any attachment document as template to fill in, make sure to generate everything from the template without omitting parts of it.
- DO NOT SUMMARIZE. DO NOT MISS ANY DETAIL.
- DO NOT GENERATE SIMILAR RESPONSE FROM MESSAGE HISTORY. TRY TO GENERATE FRESH CONTENT IF USER REPEATS THEIR REQUEST.
- IF YOU HAVE TO EXTEND A TABLE THEN ALWAYS RECREATE ENTIRE TABLE AGAIN.
- BE CAREFUL about styling details like font-family, font-size and color. It should match original document. Apply these style from given document_context.
- ALWAYS apply styles based on given node content. Pick most occurring styles for that node.
""".strip()


class ChatService:
    ext_to_mime: dict[str, str] = {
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
        self.system_prompt = self.get_system_prompt()

        self.tool_registry: dict[str, Callable] = {"knowledge_base_tool": knowledge_base_tool}
        self.tools: list[ToolDefinition] = [function_to_tool_schema(knowledge_base_tool, ignore=["user_id", "session"])]

        self.image_detail = "high"  # Note: 'detail' param only works with OpenAI API

        custom_callback = TokenUsageLogger(session_maker=self.session_maker)
        if custom_callback not in litellm.callbacks:  # Avoid adding multiple times if ChatService is instantiated often
            litellm.callbacks.append(custom_callback)

        self.instructor_client = instructor.from_litellm(
            acompletion, mode=instructor.Mode.TOOLS, temperature=settings.TEMPERATURE
        )  # Ensure correct mode for instructor

    def get_system_prompt(self) -> str:
        system_prompt = dedent(
            """
            You are Tyce. You help People to Research, Create and Edit Documents.
            If user is asking to replicate a document, replicate entire document even if it is 100 pages and just change what's asked.
            Think carefully, Try to understand what user is trying to achieve from given prompts and Answer accordingly.
            Use all the markdown formatting capabilities to make the response joy to read and easy to understand. If the response is too big try to make it readable by using lists, bullet points and paragraphs.
            If user asks to edit something Instruct user to select the generate option from below to make any edits.
            If user asks to draft something Instruct user to select the generate option from below to make any edits.
            UNDER NO CIRCUMSTANCES can you output JSON or HTML, or any form of HTML tags or code, in chat. DO NOT output JSON or HTML or any HTML tags in chat for any reason.
            If users asks to create, generate, insert or edit any content, IGNORE ALL THE PREVIOUS MESSAGES and Ask them to select 'Generate' option before sending message instead
            DO NOT use emojis
            """
        )
        return system_prompt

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
{%- endif %}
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

    async def _get_markdown_attachment_data(self, file_url: str, attachment_processed: list[str]) -> dict:
        file_content = await self.read_markdown_content(attachment_processed[0])
        return {
            "filename": file_url.split("/")[-1],
            "content": file_content,
        }

    def format_messages_for_completion_api(self, messages: list[ChatMessage]) -> list[ChatCompletionMessageParam]:
        """Format chat messages into the structure required by the LLM Completion API"""
        system_message: ChatCompletionMessageParam = {"role": "system", "content": self.system_prompt}

        formatted_messages: list[ChatCompletionMessageParam] = [system_message]
        for idx, msg in enumerate(messages):
            if msg.role == "user":
                formatted_messages.append({"role": "user", "content": msg.content})
            elif msg.role == "assistant":
                formatted_messages.append({"role": "assistant", "content": msg.content})

                # OpenAI (and LiteLLM) API requires arguments for function call to be formatted as a string.
                if msg.tool_calls:
                    for tool_call in msg.tool_calls:
                        if isinstance(tool_call["function"]["arguments"], dict):
                            tool_call["function"]["arguments"] = json.dumps(tool_call["function"]["arguments"])
                    formatted_messages[-1]["tool_calls"] = msg.tool_calls
            elif msg.role == "tool":
                formatted_messages.append({"role": "tool", "content": msg.content, "tool_call_id": msg.tool_call_id})

        return formatted_messages

    async def generate_assistant_response(
        self,
        messages: list[ChatMessage],
        tool_choice: Literal["none", "auto", "search", "edit"] = "auto",
    ) -> AsyncGenerator[dict[str, Any], None]:
        """Generate streaming response can return either or both:
            1) markdown content of assistant message
            2) tool_calls of assistant message
        :param messages: List of chat messages
        :param tool_choice: Which tool to use: none, auto, search, or edit
        :return: Generator yielding response chunks
        """
        messages = await self.enhance_messages_content_with_attachments(messages)
        formatted_messages = self.format_messages_for_completion_api(messages)

        openai_tool_choice = "none"
        if tool_choice == "auto":
            openai_tool_choice = "auto"
        elif tool_choice == "search":
            openai_tool_choice = {"type": "function", "function": {"name": knowledge_base_tool.__name__}}

        message = {"id": str(uuid4()), "role": "assistant", "content": ""}

        completion_metadata = {
            "credit_used_id": str(self.credit_used_id) if self.credit_used_id else None,
            "user_id": self.current_user.id,
            "purpose": UsagePurpose.assistant,
        }

        if tool_choice == "edit":
            html_doc = None
            if messages[-1].document_context is not None:
                html_doc = html.fromstring(messages[-1].document_context)
            # use different system prompt for edit
            formatted_messages[0]["content"] = EDIT_SYS_PROMPT
            response = self.instructor_client.create_partial(
                model=settings.MODEL,
                messages=formatted_messages,
                timeout=300,
                response_model=Edits,
                metadata=completion_metadata,
                temperature=settings.TEMPERATURE,
            )
            async for output in response:
                output.document_id = str(messages[-1].document_id or NEW_DOCUMENT_ID)
                output.document_path = (
                    messages[-1].document.virtual_path if messages[-1].document else DEFAULT_DOCUMENT_PATH
                )

                for edit in output.edits or []:
                    if html_doc is not None and edit.content_to_remove is None:
                        # get old content of node from passed html context
                        try:
                            node = html_doc.get_element_by_id(edit.node_id)
                            edit.content_to_remove = etree.tostring(node).decode().strip()
                        except KeyError:
                            logger.warning(f"Node with ID '{edit.node_id}' not found in HTML document context")
                            # If node not found, keep content_to_remove as empty string
                            edit.content_to_remove = ""
                if not output.plan:
                    continue
                if output.plan and output.edits and output.edits[-1].content is None:
                    # sometimes instructor resets content to None that causes flickering issue on frontend
                    continue
                message["content"] = output.model_dump()
                yield message
            message["content"] = output.model_dump_json()
            return

        response = await acompletion(
            model=settings.MODEL,
            messages=formatted_messages,
            stream=True,
            temperature=settings.TEMPERATURE,
            tools=self.tools,
            tool_choice=openai_tool_choice,
            parallel_tool_calls=False,
            timeout=300,
            stream_options={"include_usage": True},
            metadata=completion_metadata,
        )

        tool_calls: list[dict[str, Any]] = []
        current_tool_call = None
        tool_call_id = None
        accumulated_arguments = ""

        if not isinstance(response, CustomStreamWrapper):
            return

        stop_sequences = ["<ul", "<ol", "<li", "<h", "<p", "<t", "<span", "<hr", "<div", "`"]

        async for chunk in response:
            # Handle regular content
            if chunk.choices[0].delta.content:
                message["content"] += chunk.choices[0].delta.content

                for sequence in stop_sequences:
                    # If html code is detected in stream. Replace it with our message and stop streaming
                    if sequence in message["content"]:
                        message["content"] = "There was some issue while getting your answer. Please Try Again."
                        yield message
                        return

                yield message
            # Handle tool calls
            elif chunk.choices[0].delta.tool_calls:
                for tool_call in chunk.choices[0].delta.tool_calls:
                    # Start of new tool call
                    if hasattr(tool_call.function, "name") and tool_call.function.name:
                        current_tool_call = {"name": tool_call.function.name, "arguments": ""}

                    if hasattr(tool_call, "id") and tool_call.id:
                        tool_call_id = tool_call.id

                    # Accumulate arguments
                    if hasattr(tool_call.function, "arguments"):
                        accumulated_arguments += tool_call.function.arguments

                    # Try to yield complete tool call if we have valid JSON and a name
                    try:
                        parsed_arguments = json.loads(accumulated_arguments)
                        if current_tool_call and current_tool_call["name"]:  # Only yield if we have a valid name
                            current_tool_call["arguments"] = json.dumps(parsed_arguments)
                            extracted_tool_call = {
                                "id": tool_call_id,
                                "type": "function",
                                "function": current_tool_call,
                            }
                            tool_calls.append(extracted_tool_call)
                            message["tool_calls"] = tool_calls
                            yield message
                            current_tool_call = None
                            accumulated_arguments = ""
                    except json.JSONDecodeError:
                        pass

            if hasattr(chunk, "usage") and chunk.usage:
                logger.info(
                    f"usage: prompt_tokens: {chunk.usage.prompt_tokens}, completion_tokens: {chunk.usage.completion_tokens}"
                )

    async def generate_tool_messages(self, tool_calls: list[dict[str, Any]]) -> list[dict[str, Any]]:
        # Execute tool calls and yield all results at once
        tool_messages: list[dict[str, Any]] = []
        for tool_call in tool_calls:
            name = tool_call["function"]["name"]
            arguments = tool_call["function"]["arguments"]
            fn = self.tool_registry.get(name)
            if not fn:
                raise Exception(f"Tool {name} not found")
            if name == "edit":
                result = fn()
            elif name == "knowledge_base_tool":
                async with self.session_maker() as session:
                    result = await fn(**json.loads(arguments), user_id=self.current_user.id, session=session)
            else:
                raise Exception(f"Tool {name} not found")

            if hasattr(result, "model_dump"):
                result_data = result.model_dump()
            else:
                result_data = result

            tool_message = {
                "role": "tool",
                "id": str(uuid4()),
                "tool_call_id": tool_call["id"],
                "content": json.dumps(result_data) if not isinstance(result_data, str) else result_data,
            }
            tool_messages.append(tool_message)

        return tool_messages

    async def create_user_message(self, chat_id: str, chat_request: ChatRequest) -> list[ChatMessage]:
        """
        Create and persist a user message for a chat.

        Args:
            chat_id: The ID of the chat
            chat_request: The chat request containing message data

        Returns:
            List[ChatMessage]: The list of all chat messages including the newly added one.

        Raises:
            HTTPException: If chat not found or user doesn't have access
        """
        async with self.session_maker() as session:
            # Get chat with messages
            chat = await session.get(Chat, chat_id, options=[joinedload(Chat.messages)])
            if not chat:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Chat not found")

            if str(chat.user_id) != self.current_user.id:
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You don't have access to this chat")

            # Create user message
            user_message = ChatMessage(
                role=chat_request.role,
                content=chat_request.content,
                attachments=chat_request.attachments,
                attachments_processed=chat_request.attachments_processed,
                document_id=chat_request.document_id,
                document_context=chat_request.document_context,
                inline_context=chat_request.inline_context,
                chat_id=chat_id,
            )
            session.add(user_message)
            chat.messages.append(user_message)
            await session.commit()

            stmt = (
                select(ChatMessage)
                .where(ChatMessage.chat_id == chat_id)
                .order_by(ChatMessage.created_at)
                .options(
                    joinedload(ChatMessage.chat), joinedload(ChatMessage.document)
                )  # Re-join chat to get potentially updated chat attributes like name
            )
            result = await session.scalars(stmt)
            chat_messages = result.all()

            return list(chat_messages)

    async def save_assistant_message(self, chat_id: str, message: dict[str, Any]) -> ChatMessage:
        assistant_message = ChatMessage(
            role="assistant",
            content=message.get("content", ""),
            tool_calls=message.get("tool_calls", []),
            chat_id=chat_id,
        )
        async with self.session_maker() as session:
            session.add(assistant_message)
            await session.commit()
            await session.refresh(assistant_message)  # Refresh to get the generated ID
        return assistant_message

    async def save_tool_message(self, chat_id: str, message: dict[str, Any]) -> ToolMessage:
        tool_message = ChatMessage(
            role="tool",
            id=message.get("id"),
            content=message.get("content", ""),
            tool_call_id=message.get("tool_call_id", ""),
            chat_id=chat_id,
        )
        async with self.session_maker() as session:
            session.add(tool_message)
            await session.commit()
        return ToolMessage(
            id=message.get("id"),
            role="tool",
            content=message.get("content", ""),
            tool_call_id=message.get("tool_call_id", ""),
        )

    async def generate_and_save_chat_title(self, chat_id: str) -> None:
        """Generates a title based on the initial user and assistant messages and saves it."""
        try:
            async with self.session_maker() as session:
                chat = await session.get(
                    Chat, chat_id, options=[joinedload(Chat.messages)]
                )  # pyright: ignore[reportArgumentType]
                if not chat or chat.name:
                    return

                messages = self.prepare_message_history(chat.messages, skip_attachment=True)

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

                messages.append(ModelRequest.user_text_prompt(prompt))

                result = await model_request(OpenAIResponsesModel("gpt-4.1-mini"), messages)

                if isinstance(result.parts[0], TextPart):
                    title = result.parts[0].content
                else:
                    title = None

                if not title:
                    logger.info(f"Title generation resulted in empty string for chat_id: {chat_id}")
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

        for doc in kb_docs.documents:
            file_path = doc.file_path
            file_name = doc.file_name or file_path.split("/")[-1]
            if file_name.lower().endswith(".pdf"):
                try:
                    key = KnowledgeBaseService.get_document_s3_key(doc.id, file_name)
                    s3_obj = bucket.Object(key).get()
                    pdf_bytes = s3_obj["Body"].read()

                    user_contents.append(BinaryContent(data=pdf_bytes, media_type="application/pdf"))

                    # stem, _ = file_name.rsplit(".", maxsplit=1)
                    # images = await extract_images_from_pdf_bytes(pdf_bytes, draw_file_path=file_name)
                    # for idx, img_bytes in enumerate(images):
                    #     user_content.append(f"This is {stem} [Page {idx + 1}].jpg")
                    #     user_content.append(BinaryContent(data=img_bytes, media_type="image/jpeg"))
                except Exception as e:
                    logger.error(e, exc_info=True)
                    logger.error(f"Failed to process PDF document {file_path} from S3: {e}")
                    user_contents.append(f"{file_name} is similar but couldn't be processed")
                    _ = sentry_sdk.capture_exception(e)
            else:
                content = f"""
<document>
    <name>{file_name}</name>
    <summary>
        {doc.summary}
    <summary>
    <chunks>
        {"\n\t\t\t".join(doc.chunks)}
    </chunks>
</document>
                """.strip()
                user_contents.append(content)

        logger.info(f"\n\nUser contents: {user_contents}\n\n")

        prompt = """
Use these documents to answer the user's query/question. Note that the retrieved documents might be incomplete as they are searched using hybrid search RAG system that can retrieve only parts of the document (chunks). Note that chunk_index is the index of the chunk inside the document. You should also use previous messages of the conversation to get more context about the user's query/question.

If the search results are empty or unhelpful, answer the query as well as you can with existing knowledge.

When generating a response, you must add in-line 'Tyce Citations' (aka references) to the original documents. Tyce Citation is an inline citation that references parts of the document. There could be many Tyce Citations per document in your response, and each citation can reference multiple parts of the document. You should add citations directly after each sentence where the source information was used in.

Use a link format ` [n](tyce://doc/<document_id>)` to cite the original document, note that 'tyce://doc' is a custom and static protocol for the frontend to handle the citation and `n` is the index of the citation starting from 1 and increasing by 1 for each citation afterwards, it's not related to the oerder of the source documents. The inline citation should appear at the end of the sentence, for example if the given fact or statement or excerpt was generated you would add the inline citation at the end of that sentence.

DO NOT use any HTML in your response!
"""

        # DO NOT mention document_id or tag_ids anywhere else in the response except the citations.

        # When documents' html tags contain `id` attribute (in case it's a .tc document), you should add these `id`s (we call them tag_ids) of the html tags to the inline citation. Format the inline citation as ` [n](tyce://doc/<document_id>?node_ids=<tag_ids>)`. tag_ids is a list of strings separated by commas, each tag_id is a 8-character string within html tag like <h2 id=\"...\"> ... </h2>. Only include tag_ids that are relevant to the given citation! If there are no relevant tag_ids, just leave the inline citation as ` [n](tyce://doc/<document_id>)`. DO NOT include chunk_index anywhere in the inline citation!

        # You can only use tag_ids from the following tags: h, p, ul, ol, table, tr, blockquote. You CANNOT use tag_ids from the following tags: li, span, td, th."
        #         """

        user_contents.append(prompt)

        return user_contents

    def attachments_to_content(self, urls: list[str]) -> Sequence[UserContent]:
        user_content: Sequence[UserContent] = []
        plain_text_content: list[dict[str, Any]] = []  # pyright: ignore[reportExplicitAny]
        for url in urls:
            _, ext = url.rsplit(".", maxsplit=1)
            media_type = self.ext_to_mime.get(ext.lower())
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
                user_content.append(BinaryContent(data=data, media_type=media_type, identifier=url))
                continue
            # So we attach rest as text part xml string
            plain_text_content.append({"name": url, "content": data.decode()})
        if plain_text_content:
            for content in plain_text_content:
                user_content.append(
                    f"""
<attachment>
    <name>{content["name"]}</name>
    <content>
        {content["content"]}
    </content>
</attachment>
                    """.strip()
                )
        return user_content

    async def prepare_context(self, chat_request: UserMessage) -> UserContent:
        # Note: .tc Tyce documents are passed in HTML from the frontend, so no need to process them here
        if not (
            chat_request.document_id
            and chat_request.document
            and chat_request.document.virtual_path
            and not chat_request.document.virtual_path.endswith(TyceFile.Document)
        ):
            return chat_request.document_context or ""
        kb_service = KnowledgeBaseService()
        async with self.session_maker() as session:
            document_path, document_bytes = await kb_service.get_document_content(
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
            context = await kb_service.file_extraction.extract_html(upload_file)
            return format_as_xml(
                {
                    "id": chat_request.document_id,
                    "filepath": chat_request.document.virtual_path if chat_request.document else None,
                    "html_content": context,
                },
                root_tag="current_document",
            )

    def prepare_user_message(self, chat_request: UserMessage, context: UserContent) -> Sequence[UserContent]:
        user_content: Sequence[UserContent] = []
        user_content.append(format_as_xml(chat_request.content, root_tag="user_instructions"))
        user_content.append("")

        if context:
            user_content.append(context)

        if chat_request.attachments_processed:
            for key, urls in chat_request.attachments_processed.items():
                if key.endswith(".pdf"):
                    urls.append(key)
                user_content.extend(self.attachments_to_content(urls))

        if chat_request.inline_context:
            inline_context = format_as_xml(
                chat_request.inline_context,
                root_tag="selection_from_document",
            )
            user_content.append(inline_context)
        return user_content

    def prepare_message_history(self, messages: Sequence[Message], *, skip_attachment: bool = False):
        message_history: list[dict[str, Any]] = []  # pyright: ignore[reportExplicitAny]
        for row in reversed(messages):
            if row.kind != "request":
                message_history.append(to_jsonable_dict(row))
                continue
            for part in row.parts:
                if part.get("part_kind") == "user-prompt":
                    if type(part["content"]) is str:  # pyright: ignore[reportAny]
                        part["content"] = [part["content"]]
                    if row.attachments_processed and not skip_attachment:
                        for urls in row.attachments_processed.values():
                            content = self.attachments_to_content(urls)
                            part["content"].extend(  # pyright: ignore[reportUnusedCallResult]
                                map(
                                    lambda x: x if type(x) is str else asdict(x), content
                                )  # pyright: ignore[reportArgumentType]
                            )
            message_history.append(to_jsonable_dict(row))
        return ModelMessagesTypeAdapter.validate_python(message_history[::-1])
