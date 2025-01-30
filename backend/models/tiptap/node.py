from functools import reduce
from typing import Annotated, Any, Literal, TypeGuard

from pydantic import ConfigDict, Field

from models.tiptap.marks import Marks, TextStyle
from utils.pydantic import CustomModel


def is_paragraph(x: "Block") -> TypeGuard["Paragraph | Heading"]:
    return isinstance(x, Paragraph) or isinstance(x, Heading)


def is_prompt_field(x: Any) -> TypeGuard["PromptField"]:
    return isinstance(x, PromptField)


class PromptField(CustomModel):
    class Attrs(CustomModel):
        field: str
        prompt: str

    type: Literal["promptField"]
    attrs: Attrs
    # allow extra keys so that we can assign any node fields to prompt field
    model_config = ConfigDict(extra="allow")

    def replace_node(self, json_str: str):
        """Override all the attributes in order to replace the node"""
        generation = Generation.model_validate_json(json_str)
        for k, v in generation.content.model_dump().items():
            setattr(self, k, v)
        return self.model_rebuild(force=True)


class HardBreak(CustomModel):
    type: Literal["hardBreak"]


class Text(CustomModel):
    type: Literal["text"]
    text: str = Field(description="Do not generate empty text")
    marks: list[Annotated[Marks, Field(discriminator="type")]] = Field([])


class Paragraph(CustomModel):
    type: Literal["paragraph"]
    content: list[Annotated["Inline | PromptField", Field(discriminator="type")]] = Field(default=[])

    def get_prompt_fields(self):
        return list(filter(is_prompt_field, self.content))


class ListItem(CustomModel):
    type: Literal["listItem"]
    content: list["Paragraph | BulletList | OrderedList"]

    def get_prompt_fields(self):
        prompt_fields: list[PromptField] = []
        return reduce(lambda x, y: x + y.get_prompt_fields(), self.content, prompt_fields)


class BulletList(CustomModel):
    type: Literal["bulletList"]
    content: list[ListItem]


class OrderedList(CustomModel):
    type: Literal["orderedList"]
    content: list[ListItem]


class TableCellAttr(CustomModel):
    colspan: int = Field(default=1)
    rowspan: int = Field(default=1)
    colwidth: int | None = Field(default=None)


class TableHeader(CustomModel):
    type: Literal["tableHeader"]
    attrs: TableCellAttr = Field(TableCellAttr())
    content: list[Annotated["Block", Field(discriminator="type")]]

    def get_prompt_fields(self):
        paragraphs = filter(is_paragraph, self.content)
        prompt_fields: list[PromptField] = []
        return reduce(lambda x, y: x + y.get_prompt_fields(), paragraphs, prompt_fields)


class TableCell(CustomModel):
    type: Literal["tableCell"]
    attrs: TableCellAttr = Field(TableCellAttr())
    content: list[Annotated["Block", Field(discriminator="type")]]

    def get_prompt_fields(self):
        paragraphs = filter(is_paragraph, self.content)
        prompt_fields: list[PromptField] = []
        return reduce(lambda x, y: x + y.get_prompt_fields(), paragraphs, prompt_fields)


class TableRow(CustomModel):
    type: Literal["tableRow"]
    content: list[TableHeader | TableCell]


class Table(CustomModel):
    type: Literal["table"]
    # LLM gets confused and generates marks in table without this :shrug:
    marks: None
    content: list[TableRow] = Field(
        ...,
        description="Each item in list should have same number of tableHeader / tableCell. Do not generate empty tables",
    )


class Heading(CustomModel):
    class Attrs(TextStyle.Attrs):
        level: Literal[1, 2, 3, 4, 5, 6]

    type: Literal["heading"]
    attrs: Attrs = Field(Attrs(level=1))
    content: list[Annotated["Inline | PromptField", Field(discriminator="type")]]

    def get_prompt_fields(self):
        return list(filter(is_prompt_field, self.content))


class Blockquote(CustomModel):
    type: Literal["blockquote"]
    content: list[Annotated["Block", Field(discriminator="type")]]

    def get_prompt_fields(self):
        paragraphs = filter(is_paragraph, self.content)
        prompt_fields: list[PromptField] = []
        return reduce(lambda x, y: x + y.get_prompt_fields(), paragraphs, prompt_fields)


class HorizontalRule(CustomModel):
    type: Literal["horizontalRule"]


class Page(CustomModel):
    class Attrs(CustomModel):
        marginTop: int = Field(default=96)
        marginBottom: int = Field(default=96)
        marginLeft: int = Field(default=96)
        marginRight: int = Field(default=96)

    type: Literal["page"]
    attrs: Attrs = Field(Attrs())
    content: list[Annotated["Block", Field(discriminator="type")]]

    def get_prompt_fields(self):
        paragraphs = filter(is_paragraph, self.content)
        prompt_fields: list[PromptField] = []
        return reduce(lambda x, y: x + y.get_prompt_fields(), paragraphs, prompt_fields)


class Document(CustomModel):
    type: Literal["doc"]
    content: list[Page]

    def get_prompt_fields(self):
        prompt_fields: list[PromptField] = []
        return reduce(lambda x, y: x + y.get_prompt_fields(), self.content, prompt_fields)


class Generation(CustomModel):
    content: Annotated["Block | Inline", Field(discriminator="type")]


Inline = Text | HardBreak

Block = Paragraph | Table | BulletList | OrderedList | Heading | Blockquote | HorizontalRule
