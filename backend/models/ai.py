from pydantic import BaseModel

from models.tiptap.node import Block
from utils.pydantic import CustomModel


class GenerateParams(BaseModel):
    prompt: str


class StructuredOutput(CustomModel):
    content: list[Block]
