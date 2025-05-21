from functools import reduce
from typing import Annotated, Any, Literal, TypeGuard

from pydantic import ConfigDict, Field

from models.tiptap.marks import Marks, TextStyle
from utils.pydantic import CustomModel


def is_paragraph(x: Any) -> TypeGuard["Paragraph | Heading"]:
    return isinstance(x, Paragraph) or isinstance(x, Heading)


def is_prompt_field(x: Any) -> TypeGuard["PromptField"]:
    return isinstance(x, PromptField)


class BlockStyleAttrs(TextStyle.Attrs):
    leftIndent: float | int | None = Field(default=None)
    rightIndent: float | int | None = Field(default=None)
    computedLeftIndent: float | int | None = Field(default=0)
    computedRightIndent: float | int | None = Field(default=0)
    firstLineIndent: float | int | None = Field(default=None)
    beforeSpacing: float | int | None = Field(default=None)
    afterSpacing: float | int | None = Field(default=None)
    lineSpacing: float | int | None = Field(default=None)
    textAlign: Literal["left", "right", "center", "justify"] | None = Field(default=None)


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
            generation.content.marks.append(TextStyle(attrs=TextStyle.Attrs(generated=True)))
        elif hasattr(generation.content, "attrs"):
            generation.content.attrs.generated = True
        for k, v in generation.content.model_dump().items():
            setattr(self, k, v)

        return self.model_rebuild(force=True)

    def get_markdown(self):
        return ""

    def get_html(self):
        return ""


class Signature(CustomModel):
    type: Literal["signature"] = Field(default="signature")

    def get_markdown(self):
        return ""

    def get_html(self):
        return ""


class HardBreak(CustomModel):
    type: Literal["hardBreak"] = Field(default="hardBreak")

    def get_markdown(self):
        return ""

    def get_html(self):
        return "<br />"


class Text(CustomModel):
    type: Literal["text"] = Field(default="text")
    text: str = Field(description="Do not generate empty text")
    marks: list[Annotated[Marks, Field(discriminator="type")]] = Field([])

    def get_markdown(self):
        if not self.marks:
            return self.text
        self.marks.sort(key=lambda x: x._priority)
        return reduce(lambda x, y: y.get_markdown(x), self.marks, self.text.strip()) + " "

    def get_html(self):
        if not self.marks:
            return self.text
        self.marks.sort(key=lambda x: x._priority)
        return reduce(lambda x, y: y.get_html(x), self.marks, self.text.strip()) + " "


class Paragraph(CustomModel):
    type: Literal["paragraph"] = Field(default="paragraph")
    attrs: BlockStyleAttrs = Field(default=BlockStyleAttrs())

    content: list[Annotated["Inline | PromptField", Field(discriminator="type")]] = Field(default=[])

    def get_prompt_fields(self):
        return list(filter(is_prompt_field, self.content))

    def get_markdown(self):
        return "".join(
            map(
                lambda x: x.get_markdown(),
                self.content,
            )
        )

    def get_html(self):
        return f"<p>{''.join(map(lambda x: x.get_html(), self.content))}</p>"


class ListItem(CustomModel):
    type: Literal["listItem"] = Field(default="listItem")
    attrs: BlockStyleAttrs = Field(default=BlockStyleAttrs())
    content: list["Block"] = Field(default=[])

    def get_prompt_fields(self):
        prompt_fields: list[PromptField] = []
        # FIXME: now that list can contain other list this can cause issues
        return reduce(lambda x, y: x + y.get_prompt_fields(), self.content, prompt_fields)

    def get_markdown(self):
        return "\n".join(
            map(
                lambda x: x.get_markdown(),
                self.content,
            )
        )

    def get_html(self):
        return f"<li>{''.join(map(lambda x: x.get_html(), self.content))}</li>"


class ListAttrs(CustomModel):
    type: str = Field(default="")
    leftIndent: int | float | None = Field(default=0)
    rightIndent: int | float | None = Field(default=0)
    firstLineIndent: int | float | None = Field(default=0)
    start: int = Field(default=1)
    beforeSpacing: float | int | None = Field(default=None)
    afterSpacing: float | int | None = Field(default=None)
    lineSpacing: float | int | None = Field(default=None)


class BulletList(CustomModel):
    type: Literal["bulletList"] = Field(default="bulletList")
    attrs: ListAttrs = Field(default=ListAttrs())
    content: list[ListItem] = Field(default=[])

    def get_markdown(self):
        return "\n".join(
            map(
                lambda x: "- " + x.get_markdown(),
                self.content,
            )
        )

    def get_html(self):
        return f'<ul start="{self.attrs.start}" type="{self.attrs.type}">{"".join(map(lambda x: x.get_html(), self.content))}</ul>'


class OrderedList(CustomModel):
    type: Literal["orderedList"] = Field(default="orderedList")
    attrs: ListAttrs = Field(default=ListAttrs())
    content: list[ListItem] = Field(default=[])

    def get_markdown(self):
        return "\n".join(
            map(
                lambda x: f"{self.attrs.start}. " + x.get_markdown(),
                self.content,
            )
        )

    def get_html(self):
        return f'<ol start="{self.attrs.start}" type="{self.attrs.type}">{"".join(map(lambda x: x.get_html(), self.content))}</ol>'


class TableCellAttr(CustomModel):
    colspan: int = Field(default=1)
    rowspan: int = Field(default=1)
    # colwidth: int | None = Field(default=None)


class TableHeader(CustomModel):
    type: Literal["tableHeader"] = Field(default="tableHeader")
    attrs: TableCellAttr = Field(default=TableCellAttr())
    content: list[Annotated["Block", Field(discriminator="type")]]

    def get_prompt_fields(self):
        paragraphs = filter(is_paragraph, self.content)
        prompt_fields: list[PromptField] = []
        return reduce(lambda x, y: x + y.get_prompt_fields(), paragraphs, prompt_fields)

    def get_markdown(self):
        return "".join(map(lambda x: x.get_html(), self.content))

    def get_html(self):
        return f'<th rowspan="{self.attrs.rowspan}" colspan="{self.attrs.rowspan}">{"".join(map(lambda x: x.get_html(), self.content))}</th>'


class TableCell(CustomModel):
    type: Literal["tableCell"] = Field(default="tableCell")
    attrs: TableCellAttr = Field(default=TableCellAttr())
    content: list[Annotated["Block", Field(discriminator="type")]] = Field(default=[])

    def get_prompt_fields(self):
        paragraphs = filter(is_paragraph, self.content)
        prompt_fields: list[PromptField] = []
        return reduce(lambda x, y: x + y.get_prompt_fields(), paragraphs, prompt_fields)

    def get_markdown(self):
        return "".join(map(lambda x: x.get_html(), self.content))

    def get_html(self):
        return f'<td rowspan="{self.attrs.rowspan}" colspan="{self.attrs.rowspan}">{"".join(map(lambda x: x.get_html(), self.content))}</td>'


class TableRow(CustomModel):
    type: Literal["tableRow"] = Field(default="tableRow")
    content: list[Annotated[TableHeader | TableCell, Field(discriminator="type")]] = Field(default=[])

    def get_markdown(self):
        return "| " + " | ".join(map(lambda x: x.get_markdown(), self.content)) + " |"

    def get_html(self):
        return f"<tr>{''.join(map(lambda x: x.get_html(), self.content))}</tr>"


class Table(CustomModel):
    type: Literal["table"] = Field(default="table")
    content: list[TableRow] = Field(
        default=[],
        description="Each item in list should have same number of tableHeader / tableCell. Do not generate empty tables",
    )

    def get_markdown(self):
        markdown: list[str] = []
        for idx, row in enumerate(self.content):
            markdown.append(row.get_markdown())
            if idx == 0:
                markdown.append("|" + "--|" * len(row.content))
        return "\n".join(markdown)

    def get_html(self):
        return "<table>" + "".join(map(lambda x: x.get_html(), self.content)) + "</table>"


class Heading(CustomModel):
    class Attrs(BlockStyleAttrs):
        level: Literal[1, 2, 3, 4, 5, 6]

    type: Literal["heading"] = Field(default="heading")
    attrs: Attrs = Field(default=Attrs(level=1))
    content: list[Annotated["Inline | PromptField", Field(discriminator="type")]] = Field(default=[])

    def get_prompt_fields(self):
        return list(filter(is_prompt_field, self.content))

    def get_markdown(self):
        return "\n".join(
            map(
                lambda x: ("#" * self.attrs.level) + " " + x.get_markdown(),
                self.content,
            )
        )

    def get_html(self):
        inner_html = "".join(map(lambda x: x.get_html(), self.content))
        return f"<h{self.attrs.level}>{inner_html}</h{self.attrs.level}>"


class Blockquote(CustomModel):
    type: Literal["blockquote"] = Field(default="blockquote")
    content: list[Annotated["Block", Field(discriminator="type")]]

    def get_prompt_fields(self):
        paragraphs = filter(is_paragraph, self.content)
        prompt_fields: list[PromptField] = []
        return reduce(lambda x, y: x + y.get_prompt_fields(), paragraphs, prompt_fields)

    def get_markdown(self):
        return "\n".join(map(lambda x: "> " + x.get_markdown(), self.content))

    def get_html(self):
        inner_html = "".join(map(lambda x: x.get_html(), self.content))
        return f"<blockquote>{inner_html}</blockquote>"


class Image(CustomModel):
    class Attrs(CustomModel):
        src: str
        alt: str = Field(default="")
        title: str = Field(default="")

    type: Literal["image"] = Field(default="image")
    attrs: Attrs

    def get_markdown(self):
        return f'![{self.attrs.alt}]({self.attrs.src} "{self.attrs.title}")'

    def get_html(self):
        return f'<figure><img src="{self.attrs.src}" alt="{self.attrs.alt}" /><figcaption>{self.attrs.title}</figcaption></figure>'


class HorizontalRule(CustomModel):
    type: Literal["horizontalRule"] = Field(default="horizontalRule")

    def get_markdown(self):
        return "---"

    def get_html(self):
        return "<hr />"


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

    def get_markdown(self):
        return "\n".join(map(lambda x: x.get_markdown(), self.content))

    def get_html(self):
        html = "\n".join(map(lambda x: x.get_html(), self.content))
        return html


class Document(CustomModel):
    type: Literal["doc"] = Field(default="doc")
    content: list[Page] = Field(default=[])

    def get_prompt_fields(self):
        prompt_fields: list[PromptField] = []
        return reduce(lambda x, y: x + y.get_prompt_fields(), self.content, prompt_fields)

    def get_markdown(self):
        markdown = "\n".join(map(lambda x: x.get_markdown(), self.content))
        if markdown == "":
            # Embedding model requires non-empty content but we need to save empty documents in the knowledge base too
            return "empty content"
        return markdown

    def get_html(self):
        html = "\n".join(map(lambda x: x.get_html(), self.content))
        if html == "":
            # Embedding model requires non-empty content but we need to save empty documents in the knowledge base too
            return "<section></section"
        return html


class Generation(CustomModel):
    content: Annotated["Block | Inline", Field(discriminator="type")]


Inline = Text | HardBreak | Image | Signature

Block = Paragraph | Table | BulletList | OrderedList | Heading | Blockquote | HorizontalRule
