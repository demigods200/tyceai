import json
import logging
from typing import AsyncGenerator, Dict, List

import boto3
from bs4 import BeautifulSoup
from litellm import acompletion
from fastapi import HTTPException
from openai.types.chat import ChatCompletionMessageParam

from config import settings
from models.chat import AssistantMessage, Message, UserMessage, ToolMessage
from db.models import ChatMessage
from services.tools import search_knowledge_base_tool, edit_tool
from utils.supabase import SupabaseUser

logger = logging.getLogger(__name__)


class ChatService:
    def __init__(self, current_user: SupabaseUser):
        self.current_user = current_user
        # self.system_prompt = self.get_default_system_prompt()
        self.system_prompt = self.get_system_prompt()

    def get_default_system_prompt(self) -> str:
        return """You are an AI sales assistant helping users with their sales documents.
        You provide clear, professional, and helpful responses while maintaining a friendly tone."""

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
                    prompt_with_attachments = f"<context_documents>\n{attachment_contents_str}\n</context_documents>\n"

            prompt_with_edit_file = ""
            if hasattr(msg, "edit_file") and hasattr(msg, "edit_file_flat_structure") and msg.edit_file:
                prompt_with_edit_file = f"""<document_to_edit>
                    <filepath>{msg.edit_file}</filepath>
                    <file_content>{msg.edit_file_md}</file_content>
                    <flattened_structure>{msg.edit_file_flat_structure}</flattened_structure>
                </document_to_edit>\n"""

            msg.content = f"{prompt_with_attachments}{prompt_with_edit_file}\n\n{msg.content}"

        return messages

    def format_messages_for_completion_api(self, messages: list[ChatMessage]) -> list[ChatCompletionMessageParam]:
        """Format chat messages into the structure required by the LLM Completion API"""
        system_message: ChatCompletionMessageParam = {"role": "system", "content": self.system_prompt}

        formatted_messages: list[ChatCompletionMessageParam] = [system_message]
        for msg in messages:
            if msg.role == "user":
                formatted_messages.append({"role": "user", "content": msg.content})
            elif msg.role == "assistant":
                formatted_messages.append({"role": "assistant", "content": msg.content})
            elif msg.role == "tool":
                formatted_messages.append(
                    {
                        "role": "assistant",
                        "content": None,
                        "tool_calls": [
                            {
                                "id": str(msg.id),
                                "type": "function",
                                "function": {"name": msg.name, "arguments": json.dumps(msg.args)},
                            }
                        ],
                    }
                )
                formatted_messages.append({"role": "tool", "content": msg.content, "tool_call_id": str(msg.id)})

        return formatted_messages

    async def generate_response(self, messages: list[ChatMessage]) -> AsyncGenerator[str, None]:
        """Generate streaming response"""
        messages = await self.enhance_messages_content_with_attachments(messages)
        formatted_messages = self.format_messages_for_completion_api(messages)

        # tools = [search_knowledge_base_tool]
        # has_edit_file = any(hasattr(msg, "edit_file") and hasattr(msg, "edit_file_flat_structure") for msg in messages)
        # if has_edit_file:
        #     tools.append(edit_tool)

        try:
            response = await acompletion(
                model=settings.MODEL,
                messages=formatted_messages,
                stream=True,
                temperature=0.1,
                # tools=tools,
                # tool_choice="auto",
            )

            current_tool_call = None
            tool_call_id = None
            accumulated_arguments = ""

            async for chunk in response:
                # Handle tool calls
                # Because response is streaming, we need to "catch" the function name and arguments
                if chunk.choices[0].delta.tool_calls:
                    tool_call = chunk.choices[0].delta.tool_calls[0]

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
                            current_tool_call["arguments"] = parsed_arguments
                            yield {"id": tool_call_id, "type": "function", "function": current_tool_call}
                            current_tool_call = None
                            accumulated_arguments = ""
                    except json.JSONDecodeError:
                        pass

                # Handle regular content
                elif chunk.choices[0].delta.content:
                    yield chunk.choices[0].delta.content

        except Exception as e:
            print(f"Error generating response: {str(e)}")
            raise Exception(f"OpenAI API error: {str(e)}")
