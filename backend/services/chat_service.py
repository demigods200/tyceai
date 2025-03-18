import json
from typing import AsyncGenerator, Dict, List

import boto3
from bs4 import BeautifulSoup
from litellm import acompletion

from config import settings
from db.models import ChatMessage
from models.chat import AssistantMessage, Message, UserMessage, ChatAttachmentResponse
from models.s3 import S3Folder
from services.tools import  search_knowledge_base_tool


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
        """Process messages and enhance their content with file attachments."""
        for msg in messages:
            if isinstance(msg, UserMessage) and msg.attachments:
                attachment_contents = []
                for file_url, file_content in zip(msg.attachments, msg.attachmentsContent):
                    attachment_contents.append(
                        f"<filename>{file_url.split('/')[-1]}</filename>\n"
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
