import json
from typing import AsyncGenerator, Dict, List, Optional

import boto3
from bs4 import BeautifulSoup
from litellm import acompletion
from openai import AsyncOpenAI

from config import settings
from models.chat import Message


class ChatService:
    def __init__(self, client: AsyncOpenAI):
        self.client = client
        self.template_name = None
        self.system_prompt = self.get_default_system_prompt()

    @classmethod
    async def create(cls) -> "ChatService":
        """Factory method to create ChatService instance because of async function call"""
        service = cls(
            client=AsyncOpenAI(api_key=settings.OPENAI_API_KEY),
        )

        service.system_prompt = await service.get_system_prompt()

        return service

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
            )

            response = s3_client.get_object(Bucket=settings.S3_BUCKET_NAME, Key=template_url)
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

    async def generate_prompt_questions(self, prompt_fields: List[Dict[str, str]], messages_content: str) -> str:
        """Generate ordered questions for prompt fields using OpenAI"""
        prompt_text = "\n".join(
            [f"Field: {field['field_name']}\nPrompt Description: {field['prompt']}" for field in prompt_fields]
        )
        print("prompt_text: \n", prompt_text)
        print("\n\n\nmessages_content: \n", messages_content)

        message_prompt = f"""
`prompt_fields`:
\"\"\"
{prompt_text}
\"\"\"
The above prompt_fields are the parts/fields of the document that needs to be generated / filled-in which are taken from the contract template.

`messages_content`:
\"\"\"
{messages_content}
\"\"\"
The above messages_content is the context information that user has provided in the chat (can include attached documents like meeting notes, transcripts and email threads) which you need to use to fill in the prompt fields.

I want you to do the following: produce specific questions to gather information to fill-in each prompt field that can't be answered from the messages_content alone.
Each Prompt Description in the prompt_fields describes what should be filled-in into that Field. You have to use the content in the messages_content to try to fill-in the fields. So in the case of the content in messages_content doesn't have the information to fill-in the field, you need generate questions to gather information from the user. Don't ask questions that can be answered by the content in the messages_content. You can consolidate some questions that are similar into one question (e.g. start and end date of the project can be asked in one question). In the `messages_content` do not take any information from similar projects, only take information relating to what the user gave about this project specifically.
You need to output response in JSON format like so:
{{
    "field_names": [
        {{ "prompt_field1": "prompt1", "question": "question1" }},
        {{ "prompt_field2": "prompt2", "question": "question2" }},
    ]
}}
Note, if the prompt field can be filled in from the messages_content, you should not even produce a prompt_field object/dict (and corresponding question) in the json output."""
        message_prompt += "\nTry to only ask 3 questions which related to these topics: 1) start and end date of the project (if both, then ask in one question! don't ask separate questions for start and end date), 2) scope of work, 3) pricing, what is included in price."  # TODO: delete this
        message_prompt += "\nLimit the number of questions to 3 maximum!"  # TODO: delete this
        messages = [{"role": "user", "content": message_prompt}]
        print("messages: ", messages)

        try:
            response = await acompletion(
                model=settings.MODEL,
                messages=messages,
                temperature=0.7,
                stream=False,
                response_format={"type": "json_object"},
                timeout=30,
                max_retries=3,
            )
            return response.choices[0].message.content
        except Exception as e:
            print(f"Error generating questions: {str(e)}")
            raise

    async def get_system_prompt(self) -> str:
        system_prompt = """You are an AI assistant for sales teams called Tyce, you are helping a salesperson Lylia of a services company to draft and generate sales documents like Statement of Work.
Salesperson might attach documents from communication with clients like meetings notes, transcripts and email threads to the chat. Your goal can be either 1) do general ChatGPT-like conversation and question answering, or 2) generation of sales documents using a template file. User could provide more context about the deal/project that will be used in contract generation. However, most often that context will not have full information to fill in the template fields.
In that case you will have access to the tool called `generate-questions` to generate questions to ask the user to provide more information. In this case you should ask the user question one by one using the list of questions which are the output of the `generate-questions` tool. The user will try to respond to the question: he/she can answer it fully, partially or decide to skip it.

1. To the first user message, you must respond to ask Lylia to provide / attach any relevant information to the deal in 1 sentence.
2. To the second user message, you must respond with the following json (ONLY OUTPUT THIS JSON that starts and ends with `{` and `}`, NO OTHER TEXT):
{
    "text": "Based on the information you provided, I found 3 most relevant projects. What is the most relevant project that you want to include when generating this contract?",
    "type": "ProjectCard",
    "props": [
        {
            "name": "Content Management System",
            "description": "Public site CMS development",
            "amount": 250000,
            "duration": 12,
            "margin": 27,
            "companyName": "BMO Bank"
        },
        {
            "name": "Credit Card Onboarding Enhancement",
            "description": "Web App enhancements for credit card onboarding system",
            "amount": 475000,
            "duration": 20,
            "margin": 30,
            "companyName": "Wells Fargo"
        },
        {
            "name": "Wealth Management Platform",
            "description": "Web App for wealth management services",
            "amount": 675000,
            "duration": 24,
            "margin": 31,
            "companyName": "Morgan Stanley"
        }
    ]
}
3. To the third user message, you must trigger the `generate-questions` tool with the following arguments. And after that you can ask questions one by one to the user.
"""  # TODO: remove Lylia from the prompt
        return system_prompt

    async def generate_response(self, messages: list, tools: Optional[list] = None) -> AsyncGenerator[str, None]:
        """Generate streaming response"""
        formatted_messages = [{"role": "system", "content": self.system_prompt}]

        def format_message(msg: Message):
            if not msg.tool_calls:
                return msg

            formatted_msg = msg.model_copy()
            for tool_call in formatted_msg.tool_calls:
                if isinstance(tool_call.function["arguments"], dict):
                    tool_call.function["arguments"] = json.dumps(tool_call.function["arguments"])
            return formatted_msg

        formatted_messages.extend(format_message(msg) for msg in messages)

        try:
            response = await acompletion(
                model=settings.MODEL,
                messages=formatted_messages,
                stream=True,
                temperature=0.7,
                tools=tools,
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
                            # yield tool_call_id, current_tool_call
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
