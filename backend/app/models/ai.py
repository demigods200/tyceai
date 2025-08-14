from pydantic import BaseModel

from app.models.tiptap.node import Block
from app.utils.pydantic import CustomModel


class GenerateParams(BaseModel):
    prompt: str


class StructuredOutput(CustomModel):
    content: list[Block]
