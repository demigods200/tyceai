import json
import logging
from collections.abc import AsyncGenerator
from typing import Any, Callable, Literal
from uuid import uuid4

import boto3
import instructor
import litellm
from fastapi import HTTPException, status
from jinja2 import Template
from litellm import acompletion
from litellm.integrations.custom_logger import CustomLogger
from openai.types.chat import ChatCompletionMessageParam
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker
from sqlalchemy.orm import joinedload

from config import settings
from db.models import Chat, ChatMessage, ChatRequest, RequestStatus, TokenUsage, UsagePurpose
from models.chat import ChatRequest as ChatRequestModel
from models.chat import Edits, ToolMessage, UserMessage
from models.knowledge_base_document import SearchKnowledgeBaseResponse
from services.tools import ToolDefinition, edit_tool, edit_tool_fn
from tools.knowledge_base import knowledge_base_tool
from tools.utils import function_to_tool_schema
from utils.documents import extract_images_from_pdf_bytes, image_bytes_to_base64_uri
from utils.supabase import SupabaseUser

logger = logging.getLogger(__name__)


class MyCustomHandler(CustomLogger):
    def __init__(self, session_maker: async_sessionmaker[AsyncSession]):
        super().__init__()
        self.session_maker = session_maker

    # Async version `async_log_pre_api_call()` did NOT work! so we're using sync version for now
    def log_pre_api_call(self, model, messages, kwargs):
        logger.info(f"Pre API Call for model!")

    async def async_log_success_event(self, kwargs, response_obj, start_time, end_time):
        logger.info(f"Async Success: start_time: {start_time}, end_time: {end_time}")
        # logger.info(f"kwargs: {kwargs}")
        # logger.info(f"response_obj: {response_obj}")
        metadata = kwargs.get("litellm_params").get("metadata", {})
        chat_request_id = metadata.get("chat_request_id")
        user_id = metadata.get("user_id")
        purpose = metadata.get("purpose", UsagePurpose.assistant)

        if not chat_request_id or not user_id:
            logger.error(
                "chat_request_id or user_id not found in metadata for token usage logging. " f"Metadata: {metadata}"
            )
            return

        try:
            usage = response_obj.usage
            if usage:
                token_usage = TokenUsage(
                    chat_request_id=chat_request_id,
                    user_id=user_id,
                    purpose=purpose,
                    completion_api_id=response_obj.id,
                    prompt_tokens=usage.prompt_tokens,
                    completion_tokens=usage.completion_tokens,
                    total_tokens=usage.total_tokens,
                    cached_tokens=getattr(usage, "cached_tokens", 0),  # cached_tokens might not always be present
                )
                async with self.session_maker() as session:
                    session.add(token_usage)
                    await session.commit()
                logger.info(f"TokenUsage logged for chat_request_id: {chat_request_id}, purpose: {purpose}")
            else:
                logger.warning(f"No usage information in response_obj for chat_request_id: {chat_request_id}")
        except Exception as e:
            logger.error(f"Failed to log TokenUsage for chat_request_id: {chat_request_id}. Error: {e}", exc_info=True)

    # async def async_log_failure_event(self, kwargs, response_obj, start_time, end_time):
    #     logger.info(f"On Async Failure: start_time: {start_time}, end_time: {end_time}")


class ChatService:
    def __init__(
        self, current_user: SupabaseUser, session_maker: async_sessionmaker[AsyncSession], chat_request_id: str
    ):
        self.current_user = current_user
        self.session_maker = session_maker
        self.chat_request_id = chat_request_id
        self.system_prompt = self.get_system_prompt()

        self.tool_registry: dict[str, Callable] = {"knowledge_base_tool": knowledge_base_tool, "edit": edit_tool_fn}
        self.tools: list[ToolDefinition] = [
            function_to_tool_schema(knowledge_base_tool, ignore=["user_id", "session"]),
            edit_tool,
        ]

        self.s3_client = boto3.client(
            "s3",
            aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
            aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
            region_name=settings.AWS_REGION,
            endpoint_url=settings.s3_endpoint,
        )
        self.image_detail = "high"  # Note: 'detail' param only works with OpenAI API

        custom_callback = MyCustomHandler(session_maker=self.session_maker)
        if custom_callback not in litellm.callbacks:  # Avoid adding multiple times if ChatService is instantiated often
            litellm.callbacks.append(custom_callback)

        self.instructor_client = instructor.from_litellm(
            acompletion, mode=instructor.Mode.TOOLS
        )  # Ensure correct mode for instructor

    def get_system_prompt(self) -> str:
        system_prompt = """You are an AI assistant called Tyce, you help employees of companies. Follow instructions of the user carefully and concisely."""
        return system_prompt

    async def read_markdown_content(self, file_path: str) -> str:
        # TODO: refactor this to s3_service.py instead
        try:
            key = f"{file_path.lstrip('/')}"
            if not key.endswith(".md"):
                extension = key.split(".")[-1]
                raise ValueError(f"Unsupported file type: {extension}")

            try:
                response = self.s3_client.get_object(Bucket=settings.s3_bucket_name, Key=key)
                content = response["Body"].read()

                return content.decode("utf-8")

            except self.s3_client.exceptions.NoSuchKey:
                raise HTTPException(status_code=404, detail=f"File not found: {key}")
            except self.s3_client.exceptions.NoSuchBucket:
                raise HTTPException(status_code=404, detail=f"Bucket not found: {settings.s3_bucket_name}")

        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))
        except Exception as e:
            print(f"Error processing file content: {str(e)}")
            raise HTTPException(status_code=500, detail=f"Failed to process file: {str(e)}")

    async def enhance_messages_content_with_attachments(self, messages: list[ChatMessage]) -> list[ChatMessage]:
        prompt_template = Template(
            """
{%- if attachments %}
<context_documents>
{%- for att in attachments %}
    <attachment_filename>{{ att.filename }}</attachment_filename>
    <attachment_content>{{ att.content }}</attachment_content>
{%- endfor %}
</context_documents>
{%- endif %}
{%- if document_to_edit %}
<document_to_edit>
    <filepath>{{ document_to_edit.filepath }}</filepath>
    <file_content>{{ document_to_edit.file_content }}</file_content>
    <flattened_structure>{{ document_to_edit.flattened_structure }}</flattened_structure>
</document_to_edit>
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

        for msg in messages:
            if msg.role != "user":
                continue

            images_content = []
            attachments = []  # doesn't include PDFs which are processed as images
            document_to_edit = None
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

            if hasattr(msg, "edit_file") and hasattr(msg, "edit_file_flat_structure") and msg.edit_file:
                document_to_edit = {
                    "filepath": msg.edit_file,
                    "file_content": msg.edit_file_md,
                    "flattened_structure": msg.edit_file_flat_structure,
                }

            if msg.inline_context:
                selection_from_document = msg.inline_context

            text_content = prompt_template.render(
                attachments=attachments,
                document_to_edit=document_to_edit,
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
                response = self.s3_client.get_object(Bucket=settings.s3_bucket_name, Key=s3_key)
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
        """Generate streaming response
                can return either or both:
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
        elif tool_choice == "edit":
            openai_tool_choice = {"type": "function", "function": {"name": "edit"}}

        message = {"id": str(uuid4()), "role": "assistant", "content": ""}

        completion_metadata = {
            "chat_request_id": str(self.chat_request_id) if self.chat_request_id else None,
            "user_id": self.current_user.id,
            "purpose": UsagePurpose.assistant,
        }

        if tool_choice == "edit":
            response = self.instructor_client.create_partial(
                model=settings.MODEL,
                messages=formatted_messages,
                timeout=300,
                response_model=Edits,
                metadata=completion_metadata,  # Pass metadata for instructor
            )
            async for w in response:
                message["content"] = w.model_dump_json()
                yield message
            return

        response = await acompletion(
            model=settings.MODEL,
            messages=formatted_messages,
            stream=True,
            temperature=0.1,
            tools=self.tools,
            tool_choice=openai_tool_choice,
            parallel_tool_calls=False,
            timeout=300,
            stream_options={"include_usage": True},
            metadata=completion_metadata,  # Pass metadata for acompletion
        )

        tool_calls: list[dict[str, Any]] = []
        current_tool_call = None
        tool_call_id = None
        accumulated_arguments = ""

        async for chunk in response:
            # Handle regular content
            if chunk.choices[0].delta.content:
                message["content"] += chunk.choices[0].delta.content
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

            if chat.user_id != self.current_user.id:
                raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You don't have access to this chat")

            # Create user message
            user_message = ChatMessage(
                role=chat_request.role,
                content=chat_request.content,
                attachments=chat_request.attachments,
                attachments_processed=chat_request.attachments_processed,
                edit_file=chat_request.edit_file,
                edit_file_md=chat_request.edit_file_md,
                edit_file_flat_structure=chat_request.edit_file_flat_structure,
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
                    joinedload(ChatMessage.chat)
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

    async def generate_and_save_chat_title(
        self, chat_id: str, user_content: str, assistant_message: dict[str, Any]
    ) -> None:
        """Generates a title based on the initial user and assistant messages and saves it."""
        try:
            assistant_content_summary = ""
            if assistant_message.get("content"):
                assistant_content_summary = assistant_message["content"][:1000]
            elif assistant_message.get("tool_calls"):
                tool_name = assistant_message["tool_calls"][0]["function"]["name"]
                assistant_content_summary = f"Assistant initiated tool: {tool_name} with arguments: {assistant_message['tool_calls'][0]['function']['arguments']}"
            else:
                logger.warning("No assistant message content or tool calls found. Title generation incorrect.")

            prompt = f"""Based on the start of the conversation below, generate a concise title with the following requirements:
- max 5 words long
- max 30 characters long
- plain text
- no quotes
- no markdown

User message: {user_content[:1000]}
Assistant message: {assistant_content_summary}

Title:"""

            title_completion_metadata = {
                "chat_request_id": str(self.chat_request_id) if self.chat_request_id else None,
                "user_id": self.current_user.id,
                "purpose": UsagePurpose.title,
            }

            title_response = await acompletion(
                model="gpt-4o-mini",
                messages=[{"role": "user", "content": prompt}],
                temperature=0.2,
                stream=False,
                metadata=title_completion_metadata,  # Pass metadata for title generation
            )
            generated_title = title_response.choices[0].message.content.strip()

            if not generated_title:
                logger.warning(f"Title generation resulted in empty string for chat_id: {chat_id}")
                return

            # Save the title to the database
            async with self.session_maker() as session:
                chat = await session.get(Chat, chat_id)
                if chat and not chat.name:
                    chat.name = generated_title
                    await session.commit()
                    logger.info(f"Successfully generated and saved title for chat_id {chat_id}: {generated_title}")
                elif chat and chat.name:
                    logger.warning(f"Chat {chat_id} already has a title, skipping update.")
                else:
                    logger.warning(f"Chat {chat_id} not found during title saving.")

        except Exception as e:
            # Don't raise an error here, failure here shouldn't break the chat flow
            logger.error(f"Failed to generate or save chat title for chat_id {chat_id}: {e}", exc_info=True)

    async def build_user_message_from_kb_docs(
        self,
        kb_docs: SearchKnowledgeBaseResponse,
    ) -> UserMessage:
        """Build a user message from a list of knowledge base documents, including images of PDFs."""
        pdf_attachments: list[str] = []
        pdf_images: dict[str, list[str]] = {}  # { "pdf_path": ["image_path_1", "image_path_2", ...] }
        text_documents: list[str] = []

        for doc in kb_docs:
            file_path = doc["file_path"]
            file_name = doc.get("file_name") or file_path.split("/")[-1]
            if file_name.lower().endswith(".pdf"):
                pdf_attachments.append(file_path)

                # TODO: refactor image extraction to be done during Ingestion to KB instead
                # Download PDF from S3
                s3_key = f"{self.current_user.id}/{file_path.lstrip(" / ")}"
                s3_obj = self.s3_client.get_object(Bucket=settings.s3_bucket_name, Key=s3_key)

                pdf_bytes = s3_obj["Body"].read()
                logger.info(f"Extracting images from PDF: {file_path}")
                filename = file_path.split("/")[-1]
                images = await extract_images_from_pdf_bytes(pdf_bytes, draw_file_path=filename)
                # Save each image to a temp S3 folder under the user id and populate pdf_images
                temp_folder = f"{self.current_user.id}/temp/{file_name}/"
                image_paths = []
                for idx, img_bytes in enumerate(images):
                    image_s3_key = f"{temp_folder}page_{idx+1}.jpg"
                    self.s3_client.put_object(
                        Bucket=settings.s3_bucket_name, Key=image_s3_key, Body=img_bytes, ContentType="image/jpeg"
                    )
                    image_paths.append(image_s3_key)

                pdf_images[file_path] = image_paths

            else:
                document_content = doc.get("content")
                if document_content:
                    doc_str = f"<document_filepath>{file_name}</document_filepath>\n<document_content>{document_content}</document_content>"
                    text_documents.append(doc_str)

        text_content_str = f"<documents_fetched_from_search>{'\n'.join(text_documents)}</documents_fetched_from_search> The above are the contents of the documents (note that pdfs are represented as images) of the search results. Use the documents and images to answer the user's question."

        return UserMessage(
            role="user",
            content=text_content_str,
            attachments=pdf_attachments,
            attachments_processed=pdf_images,
        )
