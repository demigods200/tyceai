from typing import Literal

from pydantic import BaseModel, Field

from models.tiptap.marks import Code, Marks


class PropmptField(BaseModel):
    class Attrs(BaseModel):
        field: str
        prompt: str

    type: Literal["promptField"]
    attr: Attrs


class Text(BaseModel):
    type: Literal["text"]
    text: str = Field(description="Do not generate empty text")
    marks: list[Marks | Code]


class Paragraph(BaseModel):
    type: Literal["paragraph"]
    content: list[Text]


class ListItem(BaseModel):
    type: Literal["listItem"]
    content: list[Paragraph]


class BulletList(BaseModel):
    type: Literal["bulletList"]
    content: list[ListItem]


class OrderedList(BaseModel):
    type: Literal["orderedList"]
    content: list[ListItem]


class TableCellAttr(BaseModel):
    colspan: int
    rowspan: int
    colwidth: int


class TableHeader(BaseModel):
    type: Literal["tableHeader"]
    attrs: TableCellAttr
    content: list["Block"]


class TableCell(BaseModel):
    type: Literal["tableCell"]
    attrs: TableCellAttr
    content: list["Block"]


class TableRow(BaseModel):
    type: Literal["tableRow"]
    content: list[TableHeader | TableCell]


class Table(BaseModel):
    type: Literal["table"]
    content: list[TableRow]


class Heading(BaseModel):
    class Attrs(BaseModel):
        level: Literal[1, 2, 3, 4, 5, 6]

    type: Literal["heading"]
    attrs: Attrs
    content: list["Inline"]


class Blockquote(BaseModel):
    type: Literal["blockquote"]
    content: list["Block"]


class HorizontalRule(BaseModel):
    type: Literal["horizontalRule"]


class Page(BaseModel):
    type: Literal["page"]
    content: list["Block"]


Inline = Text
Block = Paragraph | Table | BulletList | OrderedList | Heading | Blockquote | HorizontalRule
