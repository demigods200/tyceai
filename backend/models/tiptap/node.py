from functools import reduce
from typing import Annotated, Any, Literal, TypeGuard

from models.tiptap.marks import Marks, TextStyle
from pydantic import ConfigDict, Field
from utils.pydantic import CustomModel


def is_paragraph(x: Any) -> TypeGuard["Paragraph | Heading"]:
    return isinstance(x, Paragraph) or isinstance(x, Heading)


def is_prompt_field(x: Any) -> TypeGuard["PromptField"]:
    return isinstance(x, PromptField)


class PromptField(CustomModel):
    class Attrs(CustomModel):
        field: str
        prompt: str

    type: Literal["promptField"] = Field(default="promptField")
    attrs: Attrs
    # allow extra keys so that we can assign any node fields to prompt field
    model_config = ConfigDict(extra="allow")

    def replace_node(self, json_str: str):
        """Override all the attributes in order to replace the node"""
        # TODO: Now that we have access to parent node using _parent.
        #       use it to properly replace the entire node instead of overriding attributes
        generation = Generation.model_validate_json(json_str)
        if isinstance(generation.content, Text):
            generation.content.marks.append(
                TextStyle(attrs=TextStyle.Attrs(generated=True))
            )
        elif hasattr(generation.content, "attrs"):
            generation.content.attrs.generated = True
        for k, v in generation.content.model_dump().items():
            setattr(self, k, v)

        return self.model_rebuild(force=True)


class HardBreak(CustomModel):
    type: Literal["hardBreak"] = Field(default="hardBreak")


class Text(CustomModel):
    type: Literal["text"] = Field(default="text")
    text: str = Field(description="Do not generate empty text")
    marks: list[Annotated[Marks, Field(discriminator="type")]] = Field([])


class Paragraph(CustomModel):
    type: Literal["paragraph"] = Field(default="paragraph")
    attrs: TextStyle.Attrs  = Field(default=TextStyle.Attrs())

    content: list[Annotated["Inline | PromptField", Field(discriminator="type")]] = (
        Field(default=[])
    )

    def get_prompt_fields(self):
        return list(filter(is_prompt_field, self.content))


class ListItem(CustomModel):
    type: Literal["listItem"] = Field(default="listItem")
    content: list["Paragraph | BulletList | OrderedList"] = Field(default=[])

    def get_prompt_fields(self):
        prompt_fields: list[PromptField] = []
        # FIXME: now that list can contain other list this can cause issues
        return reduce(
            lambda x, y: x + y.get_prompt_fields(), self.content, prompt_fields
        )


class ListAttrs(CustomModel):
    type: str = Field(default="")
    level: int = Field(default=0)
    leftIndent: int = Field(default=0)
    rightIndent: int = Field(default=0)
    firstLineIndent: int = Field(default=0)
    start: int = Field(default=0)
    num_id: int = Field(default=0)
    generated: bool = Field(default=False)


class BulletList(CustomModel):
    type: Literal["bulletList"] = Field(default="bulletList")
    attrs: ListAttrs = Field(default=ListAttrs())
    content: list[ListItem] = Field(default=[])


class OrderedList(CustomModel):
    type: Literal["orderedList"] = Field(default="orderedList")
    attrs: ListAttrs = Field(default=ListAttrs())
    content: list[ListItem] = Field(default=[])


class TableCellAttr(CustomModel):
    colspan: int = Field(default=1)
    rowspan: int = Field(default=1)
    colwidth: int | None = Field(default=None)


class TableHeader(CustomModel):
    type: Literal["tableHeader"] = Field(default="tableHeader")
    attrs: TableCellAttr = Field(default=TableCellAttr())
    content: list[Annotated["Block", Field(discriminator="type")]]

    def get_prompt_fields(self):
        paragraphs = filter(is_paragraph, self.content)
        prompt_fields: list[PromptField] = []
        return reduce(lambda x, y: x + y.get_prompt_fields(), paragraphs, prompt_fields)


class TableCell(CustomModel):
    type: Literal["tableCell"] = Field(default="tableCell")
    attrs: TableCellAttr = Field(default=TableCellAttr())
    content: list[Annotated["Block", Field(discriminator="type")]] = Field(default=[])

    def get_prompt_fields(self):
        paragraphs = filter(is_paragraph, self.content)
        prompt_fields: list[PromptField] = []
        return reduce(lambda x, y: x + y.get_prompt_fields(), paragraphs, prompt_fields)


class TableRow(CustomModel):
    type: Literal["tableRow"] = Field(default="tableRow")
    content: list[TableHeader | TableCell] = Field(default=[])


class Table(CustomModel):
    type: Literal["table"] = Field(default="table")
    # LLM gets confused and generates marks in table without this :shrug:
    marks: None = Field(default=None)
    content: list[TableRow] = Field(
        default=[],
        description="Each item in list should have same number of tableHeader / tableCell. Do not generate empty tables",
    )


class Heading(CustomModel):
    class Attrs(TextStyle.Attrs):
        level: Literal[1, 2, 3, 4, 5, 6]

    type: Literal["heading"] = Field(default="heading")
    attrs: Attrs = Field(default=Attrs(level=1))
    content: list[Annotated["Inline | PromptField", Field(discriminator="type")]] = (
        Field(default=[])
    )

    def get_prompt_fields(self):
        return list(filter(is_prompt_field, self.content))


class Blockquote(CustomModel):
    type: Literal["blockquote"] = Field(default="blockquote")
    content: list[Annotated["Block", Field(discriminator="type")]]

    def get_prompt_fields(self):
        paragraphs = filter(is_paragraph, self.content)
        prompt_fields: list[PromptField] = []
        return reduce(lambda x, y: x + y.get_prompt_fields(), paragraphs, prompt_fields)


class Image(CustomModel):
    class Attrs(CustomModel):
        src: str
        alt: str = Field(default="")
        title: str = Field(default="")

    type: Literal["image"] = Field(default="image")
    attrs: Attrs


class HorizontalRule(CustomModel):
    type: Literal["horizontalRule"] = Field(default="horizontalRule")


class Page(CustomModel):
    class Attrs(CustomModel):
        marginTop: int = Field(default=96)
        marginBottom: int = Field(default=96)
        marginLeft: int = Field(default=96)
        marginRight: int = Field(default=96)

    type: Literal["page"] = Field(default="page")
    attrs: Attrs = Field(default=Attrs())
    content: list[Annotated["Block", Field(discriminator="type")]] = Field(default=[])

    def get_prompt_fields(self):
        paragraphs = filter(is_paragraph, self.content)
        prompt_fields: list[PromptField] = []
        return reduce(lambda x, y: x + y.get_prompt_fields(), paragraphs, prompt_fields)


class Document(CustomModel):
    type: Literal["doc"] = Field(default="doc")
    content: list[Page] = Field(default=[])

    def get_prompt_fields(self):
        prompt_fields: list[PromptField] = []
        return reduce(
            lambda x, y: x + y.get_prompt_fields(), self.content, prompt_fields
        )


class Generation(CustomModel):
    content: Annotated["Block | Inline", Field(discriminator="type")]


Inline = Text | HardBreak | Image

Block = (
    Paragraph | Table | BulletList | OrderedList | Heading | Blockquote | HorizontalRule
)
