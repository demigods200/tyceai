from typing import Dict, List

import boto3
from bs4 import BeautifulSoup
from litellm import acompletion

from config import settings
from models.document import Message


class DocumentService:
    def __init__(self):
        self.s3_client = boto3.client(
            "s3",
            aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
            aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
            region_name=settings.AWS_REGION,
        )

    async def get_template_content(self, template_url: str) -> str:
        try:
            response = self.s3_client.get_object(Bucket=settings.S3_BUCKET_NAME, Key=template_url)
            return response["Body"].read().decode("utf-8")
        except Exception as e:
            print(f"Error reading template from S3: {str(e)}")
            raise

    def extract_prompt_fields(self, template_html: str) -> List[Dict[str, str]]:
        soup = BeautifulSoup(template_html, "html.parser")
        prompt_fields = []

        for span in soup.find_all("span", class_="prompt-field"):
            field_name = span.get("data-field-name")
            prompt = span.get("data-prompt")
            if field_name and prompt:
                prompt_fields.append({"field_name": field_name, "prompt": prompt})

        return prompt_fields

    async def generate_sections(
        self, prompt_fields: List[Dict[str, str]], messages: List[Message]
    ) -> List[Dict[str, str]]:
        sections = []
        messages_context = "\n".join([f"{msg.role}: {msg.content}" for msg in messages])

        for field in prompt_fields:
            prompt = f"""
            <conversation_context>
            {messages_context}
            </conversation_context>

            <field_name>
            {field['field_name']}
            </field_name>

            <field_instructions>
            {field['prompt']}
            </field_instructions>

            Use the information in the conversation_context to generate the content for the field_name, the instructions what to generate is in field_instructions.
            The field names you are generating are parts/sections of the sales document (like Statement of Work).
            Don't reply with any additional information, just be concise and to the point, provide the information straight away.
            """

            try:
                response = await acompletion(
                    model=settings.MODEL,
                    messages=[{"role": "user", "content": prompt}],
                    temperature=0.1,
                    stream=False,
                    timeout=30,
                    max_retries=3,
                )

                content = response.choices[0].message.content.strip()
                sections.append({"field_name": field["field_name"], "content": content})
            except Exception as e:
                print(f"Error generating content for field {field['field_name']}: {str(e)}")
                raise

        return sections

    def fill_template(self, template_html: str, sections: List[Dict[str, str]]) -> str:
        soup = BeautifulSoup(template_html, "html.parser")

        for section in sections:
            field = soup.find("span", {"data-field-name": section["field_name"]})
            if field:
                # Create a new span with the generated content
                new_content = soup.new_tag("span")
                new_content.string = section["content"]
                field.replace_with(new_content)

        return str(soup)

    async def save_document(self, document_key: str, html_content: str) -> None:
        try:
            self.s3_client.put_object(
                Bucket=settings.S3_BUCKET_NAME,
                Key=document_key,
                Body=html_content.encode("utf-8"),
                ContentType="text/html",
            )
        except Exception as e:
            print(f"Error saving document to S3: {str(e)}")
            raise
