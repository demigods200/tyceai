import json

from openai import OpenAI
from openai.types.chat import ChatCompletionMessageParam

from app.models.ai import StructuredOutput
from app.models.tiptap.node import Document
from app.utils.logger import logger

system_prompt = """You are a document generator. You use tiptap json schema format to describe document content, highlight and formatting. From given prompt generate a good professional looking document that can be used with enterprises.""".strip()


async def generate_document_tool(prompt: str, user_id: str):
    """
    Generate professional looking documents based on the provided prompt

    :param str prompt: detailed prompt describing what to generate in document
    :param str user_id: current user id
    :param AsyncSession session: current database session
    """

    client = OpenAI()
    messages: list[ChatCompletionMessageParam] = [
        {
            "role": "system",
            "content": system_prompt,
        },
        {
            "role": "user",
            "content": prompt,
        },
    ]
    completion = client.beta.chat.completions.parse(
        model="gpt-4o",
        messages=messages,
        response_format=Document,
    )
    if document := completion.choices[0].message.parsed:
        yield document.model_dump_json()
    # with completion as stream:
    #     for chunk in stream:
    #         if chunk.type == "chunk":
    #             chunk.snapshot
    #             logger.warning(chunk.chunk.choices[0].delta.content)
    #             yield chunk.chunk.choices[0].delta.content
