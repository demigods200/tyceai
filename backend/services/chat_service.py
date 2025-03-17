import json
from typing import AsyncGenerator, Dict, List, Optional

import boto3
from bs4 import BeautifulSoup
from fastapi import HTTPException, UploadFile
from litellm import acompletion

from config import settings
from db.models import ChatMessage
from models.chat import AssistantMessage, Message, UserMessage, ChatAttachmentResponse
from models.s3 import S3Folder
from services.tools import  search_knowledge_base_tool
from services.file_extraction_service import FileExtraction


class ChatService:
    def __init__(self):
        self.template_name = None
        # self.system_prompt = self.get_default_system_prompt()
        self.system_prompt = self.get_system_prompt()

    def get_default_system_prompt(self) -> str:
        return """You are an AI sales assistant helping users with their sales documents.
        You provide clear, professional, and helpful responses while maintaining a friendly tone."""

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

    def get_system_prompt(self) -> str:
        system_prompt = """You are an AI assistant for various teams across the company called Tyce, you are helping an employee of a company to draft and generate a contract like Statement of Work or Master Service Agreement or NDA, etc...
User might attach documents from communication with clients like meetings notes, transcripts and email threads to the chat. Your goal can be either 1) do general ChatGPT-like conversation and question answering, or 2) generation of contracts using a template file, 3) search for relevant documents from a knowledge base, 4) ask questions to user to understand missing information required to generate a contract. User could provide more context about the deal/project that will be used in contract generation.

To the first user message, you must respond to ask user to provide / attach any relevant information to the project in 1 sentence.
After this first message, you can answer user's questions or trigger tools or do as usual AI assistant would do (i.e. follow instructions).
"""
        return system_prompt

    async def enhance_messages_content_with_attachments(self, messages: list[ChatMessage]) -> list[ChatMessage]:
        """Process messages and enhance their content with file attachments"""
        for msg in messages:
            if msg.role == "user" and msg.attachments:
                attachment_contents: list[str] = []
                for s3_markdown_path in msg.attachments:
                    file_content = await self.read_markdown_content(s3_markdown_path)
                    attachment_contents.append(
                        f"<filename>{s3_markdown_path.split('/')[-1]}</filename>\n" +
                        f"<file_content>{file_content}</file_content>"
                    )

                attachment_contents_str = "\n".join(attachment_contents)
                prompt_with_attachment = """<file_attachments>
                {attachments}
                </file_attachments>
                <user_instructions>{message}</user_instructions>""".format(
                    attachments=attachment_contents_str, message=msg.content
                )
                msg.content = prompt_with_attachment

        return messages

    async def read_markdown_content(self, file_path: str) -> str:
        try:
            key = file_path.lstrip("/")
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

    def format_message_for_tool_call(self, message: Message) -> dict:
        """OpenAI (and LiteLLM) API requires arguments for function call to be formatted as a string."""
        if not isinstance(message, AssistantMessage) or not message.tool_calls:
            return message

        formatted_msg = message.model_copy()
        for tool_call in formatted_msg.tool_calls:
            if isinstance(tool_call.function["arguments"], dict):
                tool_call.function["arguments"] = json.dumps(tool_call.function["arguments"])
        return formatted_msg

    async def generate_response(self, messages: list[ChatMessage]) -> AsyncGenerator[str, None]:
        """Generate streaming response"""
        formatted_messages = [{"role": "system", "content": self.system_prompt}]
        messages = await self.enhance_messages_content_with_attachments(messages)
        # formatted_messages.extend([self.format_message_for_tool_call(msg) for msg in messages])
        formatted_messages.extend([{"role": msg.role, "content": msg.content } for msg in messages])

        try:
            response = await acompletion(
                model=settings.MODEL,
                messages=formatted_messages,
                stream=True,
                temperature=0.1,
                tools=[search_knowledge_base_tool],
                tool_choice="auto",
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

    async def upload_chat_attachment(self, file: UploadFile) -> ChatAttachmentResponse:
        """Process a chat attachment by uploading original file to S3 and saving extracted markdown
        content to a different S3 folder which will be later used for AI input.
        This method ensures atomicity - either both operations succeed or both fail.
        """
        file_ext = file.filename.lower().split(".")[-1]

        if not S3Folder.validate_extension(file.filename, S3Folder.CHAT_UPLOADS_ORIGINAL):
            allowed = S3Folder.get_extensions(S3Folder.CHAT_UPLOADS_ORIGINAL)
            raise HTTPException(
                status_code=400,
                detail=f"Unsupported file type: {file_ext}. Allowed types: {', '.join(allowed)}"
            )

        original_key = f"{S3Folder.CHAT_UPLOADS_ORIGINAL.value}/{file.filename}"
        markdown_key = f"{S3Folder.CHAT_UPLOADS_MARKDOWN.value}/{file.filename}.md"

        s3_client = boto3.client(
            "s3",
            aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
            aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
            region_name=settings.AWS_REGION,
            endpoint_url=settings.s3_endpoint,
        )

        uploaded_original = False
        uploaded_markdown = False

        try:
            # 1. Read file content once and keep in memory
            content = await file.read()

            # 2. Upload original file
            await self._upload_to_s3(s3_client, original_key, content, file.content_type)
            uploaded_original = True

            # 3. Reset file for extraction
            await file.seek(0)

            # 4. Extract content
            file_extractor = FileExtraction()
            try:
                markdown_content = await file_extractor.convert_file_to_markdown(file)
            except Exception as e:
                raise HTTPException(
                    status_code=500,
                    detail=f"Failed to extract content from file: {str(e)}"
                )

            # 5. Upload extracted content
            await self._upload_to_s3(
                s3_client,
                markdown_key,
                markdown_content.encode("utf-8"),
                "text/markdown"
            )
            uploaded_markdown = True

            return ChatAttachmentResponse(
                original_url=original_key,
                markdown_url=markdown_key,
                file_name=file.filename
            )

        except Exception as e:
            await self._handle_upload_failure(
                s3_client,
                original_key if uploaded_original else None,
                markdown_key if uploaded_markdown else None,
                str(e)
            )

            # Re-raise appropriate exception
            if isinstance(e, HTTPException):
                raise
            raise HTTPException(
                status_code=500,
                detail=f"Failed to process attachment: {str(e)}"
            )

    async def _upload_to_s3(self, s3_client, key: str, content: bytes, content_type: str):
        """Upload content to S3 with error handling"""
        try:
            s3_client.put_object(
                Bucket=settings.s3_bucket_name,
                Key=key,
                Body=content,
                ContentType=content_type
            )
        except Exception as e:
            raise HTTPException(
                status_code=500,
                detail=f"Failed to upload to S3: {str(e)}"
            )

    async def _handle_upload_failure(
        self,
        s3_client,
        original_key: Optional[str],
        markdown_key: Optional[str],
        error_message: str
    ):
        """Clean up S3 objects to keep both in sync in case of failure of attachment upload."""
        try:
            if original_key:
                s3_client.delete_object(
                    Bucket=settings.s3_bucket_name,
                    Key=original_key
                )
            if markdown_key:
                s3_client.delete_object(
                    Bucket=settings.s3_bucket_name,
                    Key=markdown_key
                )
        except Exception as cleanup_error:
            # Log cleanup error but don't raise - we want to raise the original error
            print(
                f"Failed to cleanup S3 objects after error. Original error: {error_message}, "
                f"Cleanup error: {str(cleanup_error)}"
            )
