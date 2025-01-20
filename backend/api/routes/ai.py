from fastapi import APIRouter
from openai import OpenAI

from models.ai import GenerateParams, StructuredOutput

router = APIRouter(prefix="/ai", tags=["AI"])

MODEL = "gpt-4o-mini"


@router.post("/generate")
async def generate_document(params: GenerateParams):
    client = OpenAI()
    completion = client.beta.chat.completions.parse(
        model=MODEL,
        messages=[
            {"role": "system", "content": "You are a document generator tool"},
            {"role": "user", "content": params.prompt},
        ],
        response_format=StructuredOutput,
    )
    parsed_message = completion.choices[0].message.parsed

    if not parsed_message:
        raise ValueError()

    return parsed_message.content
