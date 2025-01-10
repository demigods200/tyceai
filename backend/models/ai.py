from pydantic import BaseModel

from models.tiptap.node import Block


class GenerateParams(BaseModel):
    prompt: str


class StructuredOutput(BaseModel):
    content: list[Block]
