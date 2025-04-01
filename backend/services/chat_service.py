import json
import logging
from typing import Any, AsyncGenerator, Callable, Dict, List, Literal

import boto3
from bs4 import BeautifulSoup
from fastapi import HTTPException, status
from litellm import acompletion
from sqlalchemy.orm import joinedload

from config import settings
from db.models import Chat, ChatMessage
from db.session import AsyncSession
from models.chat import AssistantMessage, ChatRequest, Message, ToolCall, ToolMessage, UserMessage
from services.tools import ToolDefinition, edit_tool_response, edit_tool_response_second_gen, search_knowledge_base_tool
from tools.edit import edit_tool
from tools.search_knowledge import search_knowledge_base
from tools.utils import execute_tool_calls, function_to_tool_schema
from utils.supabase import SupabaseUser

logger = logging.getLogger(__name__)


class ChatService:
    def __init__(self, current_user: SupabaseUser, session: AsyncSession):
        self.current_user = current_user
        self.session = session
        self.system_prompt = self.get_system_prompt()

        self.tool_registry: dict[str, Callable] = {"search_knowledge_base": search_knowledge_base, "edit": edit_tool}
        self.tools: list[ToolDefinition] = [
            function_to_tool_schema(search_knowledge_base, ignore=["user_id", "session"]),
            # edit_tool_response,
            edit_tool_response_second_gen,
        ]

    def get_system_prompt(self) -> str:
        system_prompt = """You are an AI assistant called Tyce, you help employees of companies.
You have access to 2 tools at your disposal: 1) search_knowledge_base, 2) edit. search_knowledge_base tool is used to search for relevant documents from a Knowledge Base which contains documents of a company, and edit tool is used to suggest edits to a document in the editor.
"""
        return system_prompt

    async def get_template_content(self, template_url: str) -> str:
        """Fetch template content from S3"""
        try:
            s3_client = boto3.client(
                "s3",
                aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
                aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
                region_name=settings.AWS_REGION,
                endpoint_url=settings.s3_endpoint,
            )

            response = s3_client.get_object(Bucket=settings.s3_bucket_name, Key=template_url)
            return response["Body"].read().decode("utf-8")
        except Exception as e:
            print(f"Error reading template from S3: {str(e)}")
            raise

    def extract_prompt_fields(self, html_content: str) -> List[Dict[str, str]]:
        """Extract prompt fields from HTML template"""
        soup = BeautifulSoup(html_content, "html.parser")
        prompt_fields = []

        for span in soup.find_all("span", class_="prompt-field"):
            field_name = span.get("data-field-name")
            prompt = span.get("data-prompt")
            if field_name and prompt:
                prompt_fields.append({"field_name": field_name, "prompt": prompt})

        return prompt_fields

    async def read_markdown_content(self, file_path: str) -> str:
        # TODO: refactor this to s3_service.py instead
        try:
            key = f"{self.current_user.id}/{file_path.lstrip('/')}"
            if not key.endswith(".md"):
                extension = key.split(".")[-1]
                raise ValueError(f"Unsupported file type: {extension}")

            s3_client = boto3.client(
                "s3",
                aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
                aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
                region_name=settings.AWS_REGION,
                endpoint_url=settings.s3_endpoint,
            )

            try:
                response = s3_client.get_object(Bucket=settings.s3_bucket_name, Key=key)
                content = response["Body"].read()

                return content.decode("utf-8")

            except s3_client.exceptions.NoSuchKey:
                raise HTTPException(status_code=404, detail=f"File not found: {key}")
            except s3_client.exceptions.NoSuchBucket:
                raise HTTPException(status_code=404, detail=f"Bucket not found: {settings.s3_bucket_name}")

        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))
        except Exception as e:
            print(f"Error processing file content: {str(e)}")
            raise HTTPException(status_code=500, detail=f"Failed to process file: {str(e)}")

    async def enhance_messages_content_with_attachments(self, messages: List[ChatMessage]) -> List[ChatMessage]:
        """Process messages and enhance their content with file attachments and edit file information"""
        for msg in messages:
            if msg.role == "user":
                prompt_with_attachments = ""
                if hasattr(msg, "attachments") and hasattr(msg, "attachments_md"):
                    attachment_contents = []
                    if msg.attachments:
                        for file_url, file_url_md in zip(msg.attachments, msg.attachments_md):
                            file_content = await self.read_markdown_content(file_url_md)
                            attachment_contents.append(
                                f"<filename>{file_url.split('/')[-1]}</filename>\n"
                                f"<file_content>{file_content}</file_content>"
                            )

                        attachment_contents_str = "\n".join(attachment_contents)
                        prompt_with_attachments = (
                            f"<context_documents>\n{attachment_contents_str}\n</context_documents>\n"
                        )

                prompt_with_edit_file = ""
                if hasattr(msg, "edit_file") and hasattr(msg, "edit_file_flat_structure") and msg.edit_file:
                    prompt_with_edit_file = f"""<document_to_edit>
                        <filepath>{msg.edit_file}</filepath>
                        <file_content>{msg.edit_file_md}</file_content>
                        <flattened_structure>{msg.edit_file_flat_structure}</flattened_structure>
                    </document_to_edit>\n"""

                msg.content = f"{prompt_with_attachments}{prompt_with_edit_file}\n\n{msg.content}"

        return messages

    async def format_messages_for_completion_api(self, messages: List[ChatMessage]) -> List[Dict]:
        """Format chat messages into the structure required by the LLM Completion API"""
        system_message = {"role": "system", "content": self.system_prompt}

        formatted_messages = [system_message]
        for msg in messages:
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
    ) -> AsyncGenerator[str, None]:
        """Generate streaming response
        can return either or both:
        1) markdown content of assistant message
        2) tool_calls of assistant message

        :param messages: List of chat messages
        :param tool_choice: Which tool to use: none, auto, search, or edit
        :return: Generator yielding response chunks
        """
        messages = await self.enhance_messages_content_with_attachments(messages)
        formatted_messages = await self.format_messages_for_completion_api(messages)

        openai_tool_choice = "none"
        if tool_choice == "auto":
            openai_tool_choice = "auto"

        elif tool_choice == "search":
            openai_tool_choice = {"type": "function", "function": {"name": "search_knowledge_base"}}
        elif tool_choice == "edit":
            openai_tool_choice = {"type": "function", "function": {"name": "edit"}}

        try:
            response = await acompletion(
                model=settings.MODEL,
                messages=formatted_messages,
                stream=True,
                temperature=0.1,
                tools=self.tools,
                tool_choice=openai_tool_choice,
                parallel_tool_calls=False,
            )

            tool_calls: list[dict[str, Any]] = []
            current_tool_call = None
            tool_call_id = None
            accumulated_arguments = ""

            async for chunk in response:
                # Handle regular content
                if chunk.choices[0].delta.content:
                    yield chunk.choices[0].delta.content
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
                                current_tool_call = None
                                accumulated_arguments = ""
                        except json.JSONDecodeError:
                            pass

            if tool_calls:
                yield tool_calls

        except Exception as e:
            print(f"Error generating response: {str(e)}")
            raise Exception(f"OpenAI API error: {str(e)}")

    async def generate_tool_messages(self, tool_calls: list[dict[str, Any]]) -> list[dict[str, Any]]:
        # Execute tool calls and yield all results at once
        tool_messages: list[ToolMessage] = []
        assert tool_calls, "No tool calls found in the last message"

        for tool_call in tool_calls:
            name = tool_call["function"]["name"]
            arguments = tool_call["function"]["arguments"]
            fn = self.tool_registry.get(name)
            if not fn:
                raise Exception(f"Tool {name} not found")
            if name == "edit":
                result = fn()
            elif name == "search_knowledge_base":
                result = await fn(arguments, user_id=self.current_user.id, session=self.session)
            else:
                raise Exception(f"Tool {name} not found")

            if hasattr(result, "model_dump"):
                result_data = result.model_dump()
            else:
                result_data = result

            tool_message = {
                "role": "tool",
                "tool_call_id": tool_call["id"],
                "name": tool_call["function"]["name"],
                "content": json.dumps(result_data) if not isinstance(result_data, str) else result_data,
            }
            tool_messages.append(tool_message)
        return tool_messages

    async def create_user_message(self, chat_id: str, chat_request: ChatRequest) -> Chat:
        """
        Create and persist a user message for a chat.

        Args:
            chat_id: The ID of the chat
            chat_request: The chat request containing message data

        Returns:
            Chat: The chat object

        Raises:
            HTTPException: If chat not found or user doesn't have access
        """
        # Get chat with messages
        chat = await self.session.get(Chat, chat_id, options=[joinedload(Chat.messages)])
        if not chat:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Chat not found")

        if chat.user_id != self.current_user.id:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You don't have access to this chat")

        # Create user message
        user_message = ChatMessage(
            role=chat_request.role,
            content=chat_request.content,
            attachments=chat_request.attachments,
            attachments_md=chat_request.attachments_md,
            edit_file=chat_request.edit_file,
            edit_file_md=chat_request.edit_file_md,
            edit_file_flat_structure=chat_request.edit_file_flat_structure,
            chat_id=chat_id,
        )
        self.session.add(user_message)
        chat.messages.append(user_message)
        await self.session.commit()

        return chat

    async def save_assistant_message(self, chat_id: str, message: dict) -> ChatMessage:
        assistant_message = ChatMessage(
            role="assistant",
            content=message.get("content", ""),
            tool_calls=message.get("tool_calls", []),
            chat_id=chat_id,
        )
        self.session.add(assistant_message)
        await self.session.commit()
        await self.session.refresh(assistant_message)  # Refresh to get the generated ID
        return assistant_message

    async def save_tool_message(self, chat_id: str, message: dict) -> ChatMessage:
        tool_message = ChatMessage(
            role="tool",
            content=message.get("content", ""),
            tool_call_id=message.get("tool_call_id", ""),
            name=message.get("name", ""),
            chat_id=chat_id,
        )
        self.session.add(tool_message)
        await self.session.commit()
        await self.session.refresh(tool_message)  # Refresh to get the generated ID
        return tool_message
