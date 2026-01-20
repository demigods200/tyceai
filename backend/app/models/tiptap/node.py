from functools import reduce
from logging import getLogger
from typing import Annotated, Any, Literal, TypeGuard, cast, override

from lxml import etree
from lxml.builder import E
from lxml.etree import _Element  # pyright: ignore[reportPrivateUsage]
from lxml.html.builder import CLASS
from nanoid import generate
from pydantic import AfterValidator, BeforeValidator, Field

from app.models.tiptap.marks import Marks, TextStyle
from app.services.document_parser.units import cm_to_points
from app.utils.pydantic import CustomModel, empty_to_none, normalize_number

logger = getLogger(__name__)


def is_paragraph(x: Any) -> TypeGuard["Paragraph | Heading"]:
    return isinstance(x, Paragraph) or isinstance(x, Heading)


def is_prompt_field(x: Any) -> TypeGuard["PromptField"]:
    return isinstance(x, PromptField)


class Border(CustomModel):
    style: str = "solid"
    width: int | float = 1
    color: str = "#000000"

    def get_html(self):
        return f"{self.width}pt {self.style} {self.color}"


class Borders(CustomModel):
    top: Border | None = None
    bottom: Border | None = None
    left: Border | None = None
    right: Border | None = None


class BlockStyleAttrs(TextStyle.Attrs):
    id: str = Field(default_factory=lambda: generate(size=8))
    leftIndent: Annotated[
        int | float | None,
        BeforeValidator(empty_to_none),
        AfterValidator(normalize_number),
    ] = Field(default=0)
    rightIndent: Annotated[
        int | float | None,
        BeforeValidator(empty_to_none),
        AfterValidator(normalize_number),
    ] = Field(default=0)
    firstLineIndent: Annotated[
        int | float | None,
        BeforeValidator(empty_to_none),
        AfterValidator(normalize_number),
    ] = Field(default=0)
    beforeSpacing: Annotated[
        int | float | None,
        BeforeValidator(empty_to_none),
        AfterValidator(normalize_number),
    ] = Field(default=0)
    afterSpacing: Annotated[
        int | float | None,
        BeforeValidator(empty_to_none),
        AfterValidator(normalize_number),
    ] = Field(default=0)
    lineSpacing: Annotated[
        int | float | None,
        BeforeValidator(empty_to_none),
        AfterValidator(normalize_number),
    ] = Field(default=1)
    textAlign: Literal["left", "right", "center", "justify"] | None = Field(default="left")
    # columnCount: Annotated[int | None, BeforeValidator(empty_to_none)] = Field(default=None)

    @override
    def get_css(self):
        styles: list[str] = []
        css = super().get_css()
        if css:
            styles = [*css.split("; ")]
        if self.beforeSpacing:
            styles.append(f"margin-top: {self.beforeSpacing}pt")
        if self.afterSpacing:
            styles.append(f"margin-bottom: {self.afterSpacing}pt")
        if self.lineSpacing:
            html_value = self.lineSpacing + self.lineSpacing * 0.2
            styles.append(f"line-height: {html_value}")
        if self.textAlign:
            styles.append(f"text-align: {self.textAlign}")
        if self.firstLineIndent:
            styles.append(f"text-indent: {self.firstLineIndent}pt")
        if self.leftIndent:
            styles.append(f"margin-left: {self.leftIndent}pt")
        if self.rightIndent:
            styles.append(f"margin-right: {self.rightIndent}pt")
        # if self.columnCount:
        #     styles.append(f"column-count: {self.columnCount}")

        return "; ".join(styles)


class PromptField(CustomModel):
    class Attrs(CustomModel):
        field: str
        prompt: str

    type: Literal["promptField"] = Field(default="promptField")
    attrs: Attrs
    # allow extra keys so that we can assign any node fields to prompt field
    model_config = {"extra": "allow"}

    def replace_node(self, json_str: str):
        """Override all the attributes in order to replace the node"""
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
        return E.br()


class Text(CustomModel):
    type: Literal["text"] = Field(default="text")
    text: str = Field()
    marks: list[Annotated[Marks, Field(discriminator="type")]] = Field(default=[], exclude_if=lambda v: not v)

    def get_markdown(self):
        if not self.marks:
            return self.text
        return reduce(lambda x, y: y.get_markdown(x), self.marks, self.text.strip()) + " "

    def get_html(self) -> _Element | str:
        if not self.marks:
            return self.text
        return reduce(lambda x, y: y.get_html(x), self.marks, self.text.strip())

    def cleanup(self):
        if self.marks:
            self.marks.sort(key=lambda x: x._priority)  # pyright: ignore[reportPrivateUsage]


class Tab(CustomModel):
    type: Literal["tab"] = Field(default="tab")
    # marks: list[Annotated[Marks, Field(discriminator="type")]] = Field(default=[])

    def get_markdown(self):
        return ""

    def get_html(self):
        return E.span(CLASS("tab-span"))


class Paragraph(CustomModel):
    type: Literal["paragraph"] = Field(default="paragraph")
    attrs: BlockStyleAttrs = Field(default=BlockStyleAttrs())

    content: list[Annotated["Inline | PromptField", Field(discriminator="type")]] = Field(
        default=[], exclude_if=lambda v: not v
    )

    def get_prompt_fields(self):
        return list(filter(is_prompt_field, self.content))

    def get_markdown(self):
        return "".join(
            map(
                lambda x: x.get_markdown(),
                self.content,
            )
        )

    def get_html(self, with_id: bool = True):
        attribs: dict[str, str] = {}
        if with_id and self.attrs.id:
            attribs["id"] = self.attrs.id
        if css := self.attrs.get_css():
            attribs["style"] = css
        return E.p(*map(lambda x: x.get_html(), self.content), **attribs)

    def cleanup(self):
        for inline in self.content:
            if inline.type != "text":
                continue
            filtered = list(filter(lambda x: x.type == "textStyle", inline.marks))
            if not filtered:
                continue
            (text_style,) = filtered
            text_style = cast(TextStyle, text_style)
            for key in text_style.attrs.model_fields_set:
                if getattr(text_style.attrs, key) == getattr(self.attrs, key):
                    setattr(text_style.attrs, key, None)
            if not text_style.attrs.model_dump(exclude_none=True):
                inline.marks = list(filter(lambda x: x.type != "textStyle", inline.marks))

        # merge subsequent text nodes with same marks
        new_content: list[Inline | PromptField] = []
        if self.content:
            new_content.append(self.content[0])
        for i in range(1, len(self.content)):
            inline = self.content[i]
            if inline.type != "text":
                new_content.append(inline)
                continue
            prev_inline = new_content[-1]
            if prev_inline.type != "text":
                new_content.append(inline)
                continue
            if prev_inline.marks == inline.marks:
                prev_inline.text += inline.text
            else:
                new_content.append(inline)

        # and remove empty text nodes (because prosemirror does that)
        self.content = list(filter(lambda x: x.type != "text" or x.text, new_content))
        self.attrs = BlockStyleAttrs.model_validate(self.attrs.model_dump(exclude_none=True))


class ListItem(CustomModel):
    class Attrs(CustomModel):
        id: str = Field(default_factory=lambda: generate(size=8))
        rightIndent: Annotated[
            int | float | None,
            BeforeValidator(empty_to_none),
            AfterValidator(normalize_number),
        ] = Field(default=0, exclude=True)
        absoluteLeftIndent: float | int | None = Field(default=0)
        absoluteFirstLineIndent: float | int | None = Field(default=0)
        firstLineIndent: Annotated[
            int | float | None,
            BeforeValidator(empty_to_none),
            AfterValidator(normalize_number),
        ] = Field(default=cm_to_points(0.5))
        leftIndent: Annotated[
            int | float | None,
            BeforeValidator(empty_to_none),
            AfterValidator(normalize_number),
        ] = Field(default=cm_to_points(1.25))
        beforeSpacing: Annotated[
            int | float | None,
            BeforeValidator(empty_to_none),
            AfterValidator(normalize_number),
        ] = Field(default=0)
        lineSpacing: Annotated[
            int | float | None,
            BeforeValidator(empty_to_none),
            AfterValidator(normalize_number),
        ] = Field(default=1)
        afterSpacing: Annotated[
            int | float | None,
            BeforeValidator(empty_to_none),
            AfterValidator(normalize_number),
        ] = Field(default=0)

        def get_css(self):
            styles: list[str] = []
            if self.beforeSpacing:
                styles.append(f"margin-top: {self.beforeSpacing}pt")
            if self.afterSpacing:
                styles.append(f"margin-bottom: {self.afterSpacing}pt")
            if self.firstLineIndent and (self.leftIndent or 0) < self.firstLineIndent:
                styles.append(f"padding-left: calc(-0.75em + {(self.leftIndent or 0) - self.firstLineIndent}pt)")
                styles.append(f"margin-left: calc(0.75em + {self.firstLineIndent}pt)")
            if self.lineSpacing:
                html_value = self.lineSpacing + self.lineSpacing * 0.2
                styles.append(f"line-height: {html_value}")
            return "; ".join(styles)

    type: Literal["listItem"] = Field(default="listItem")
    attrs: Attrs = Field(default=Attrs())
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

    def get_html(self, with_id: bool = True):
        attribs: dict[str, str] = {}
        if self.attrs.id:
            attribs["id"] = self.attrs.id
        if css := self.attrs.get_css():
            attribs["style"] = css

        return E.li(*map(lambda x: x.get_html(with_id), self.content), **attribs)

    def normalize_indentation(self, parent_attrs: Attrs):
        """
        Convert absolute indentation to relative
        """
        # TODO: fix indentation issue when child has less absolute indentation than parent
        self.attrs.leftIndent = (self.attrs.absoluteLeftIndent or 0) - (parent_attrs.leftIndent or 0)

        for node in self.content:
            if node.type == "bulletList" or node.type == "orderedList":
                node.normalize_indentation(self.attrs)
            elif node.type == "paragraph":
                node.attrs.rightIndent = self.attrs.rightIndent

    def cleanup(self):
        # this is only useful for `normalize_indentation` after that we can set it to 0.
        # because editor will calculate it's own absolute indent values with indentation plugin
        self.attrs.absoluteFirstLineIndent = 0
        self.attrs.absoluteLeftIndent = 0
        self.attrs = ListItem.Attrs.model_validate(self.attrs.model_dump(exclude_none=True))
        for block in self.content:
            block.cleanup()


class ListAttrs(CustomModel):
    id: str = Field(default_factory=lambda: generate(size=8))
    type: str | None = Field(default=None)
    ref: str = Field(default_factory=lambda: generate(size=8))
    start: int | None = Field(default=1)


class BulletList(CustomModel):
    type: Literal["bulletList"] = Field(default="bulletList")
    attrs: ListAttrs = Field(default_factory=lambda: ListAttrs(type="disc"))
    content: list[ListItem] = Field(default=[])

    def get_markdown(self):
        return "\n".join(
            map(
                lambda x: "- " + x.get_markdown(),
                self.content,
            )
        )

    def get_html(self, with_id: bool = True):
        attribs: dict[str, str] = {}
        if with_id and self.attrs.id:
            attribs["id"] = self.attrs.id
        if self.attrs.start:
            attribs["start"] = str(self.attrs.start)
        if self.attrs.type:
            attribs["style"] = f"list-style-type: {self.attrs.type}"
        return E.ul(*map(lambda x: x.get_html(with_id), self.content), **attribs)

    def normalize_indentation(self, parent_attrs: ListItem.Attrs):
        for item in self.content:
            item.normalize_indentation(parent_attrs)

    def cleanup(self):
        for block in self.content:
            block.cleanup()


class OrderedList(CustomModel):
    type: Literal["orderedList"] = Field(default="orderedList")
    attrs: ListAttrs = Field(default_factory=lambda: ListAttrs(type="decimal"))
    content: list[ListItem] = Field(default=[])

    def get_markdown(self):
        return "\n".join(
            map(
                lambda x: f"{self.attrs.start}. " + x.get_markdown(),
                self.content,
            )
        )

    def get_html(self, with_id: bool = True):
        attribs: dict[str, str] = {}
        if with_id and self.attrs.id:
            attribs["id"] = self.attrs.id
        if self.attrs.start:
            attribs["start"] = str(self.attrs.start)
        if self.attrs.type:
            attribs["style"] = f"list-style-type: {self.attrs.type}"
        return E.ol(*map(lambda x: x.get_html(with_id), self.content), **attribs)

    def normalize_indentation(self, parent_attrs: ListItem.Attrs):
        for item in self.content:
            item.normalize_indentation(parent_attrs)

    def cleanup(self):
        for block in self.content:
            block.cleanup()


class TableCellAttrs(CustomModel):
    colspan: int = Field(default=1)
    rowspan: int = Field(default=1)

    colwidth: list[int | float] | None = Field(default=None)
    verticalAlign: Literal["top", "middle", "bottom"] | None = Field(default="top")

    background: str | None = Field(default=None)
    color: str | None = Field(default=None)

    marginTop: Annotated[
        int | float | None,
        BeforeValidator(empty_to_none),
        AfterValidator(normalize_number),
    ] = Field(default=0)
    marginBottom: Annotated[
        int | float | None,
        BeforeValidator(empty_to_none),
        AfterValidator(normalize_number),
    ] = Field(default=0)
    marginLeft: Annotated[
        int | float | None,
        BeforeValidator(empty_to_none),
        AfterValidator(normalize_number),
    ] = Field(default=0)
    marginRight: Annotated[
        int | float | None,
        BeforeValidator(empty_to_none),
        AfterValidator(normalize_number),
    ] = Field(default=0)

    borderTop: Border | None = Field(default=None)
    borderBottom: Border | None = Field(default=None)
    borderLeft: Border | None = Field(default=None)
    borderRight: Border | None = Field(default=None)

    def get_css(self):
        styles: list[str] = []
        if self.background:
            styles.append(f"background-color: {self.background}")
        if self.color:
            styles.append(f"color: {self.color}")
        if self.verticalAlign:
            styles.append(f"vertical-align: {self.verticalAlign}")

        if self.borderTop:
            styles.append(f"border-top: {self.borderTop.get_html()}")
        if self.borderBottom:
            styles.append(f"border-bottom: {self.borderBottom.get_html()}")
        if self.borderLeft:
            styles.append(f"border-left: {self.borderLeft.get_html()}")
        if self.borderRight:
            styles.append(f"border-right: {self.borderRight.get_html()}")

        if self.marginTop:
            styles.append(f"padding-top: {self.marginTop}pt")
        if self.marginBottom:
            styles.append(f"padding-bottom: {self.marginBottom}pt")
        if self.marginLeft:
            styles.append(f"padding-left: {self.marginLeft}pt")
        if self.marginRight:
            styles.append(f"padding-right: {self.marginRight}pt")
        return styles


class TableHeader(CustomModel):
    type: Literal["tableHeader"] = Field(default="tableHeader")
    attrs: TableCellAttrs = Field(default=TableCellAttrs())
    content: list[Annotated["Block", Field(discriminator="type")]]

    def get_prompt_fields(self):
        paragraphs = filter(is_paragraph, self.content)
        prompt_fields: list[PromptField] = []
        return reduce(lambda x, y: x + y.get_prompt_fields(), paragraphs, prompt_fields)

    def get_markdown(self):
        return "".join(map(lambda x: etree.tostring(x.get_html()).decode(), self.content))

    def get_html(self, with_id: bool = True) -> _Element:
        attribs: dict[str, str] = {}
        if css := self.attrs.get_css():
            attribs["style"] = "; ".join(css)
        if colwidth := self.attrs.colwidth:
            attribs["colwidth"] = ",".join(map(str, colwidth))
        if self.attrs.rowspan:
            attribs["rowspan"] = str(self.attrs.rowspan)
        if self.attrs.colspan:
            attribs["colspan"] = str(self.attrs.colspan)

        return E.th(*map(lambda x: x.get_html(with_id), self.content), **attribs)

    def cleanup(self):
        self.attrs = TableCellAttrs.model_validate(self.attrs.model_dump(exclude_none=True))
        for block in self.content:
            block.cleanup()


class TableCell(CustomModel):
    type: Literal["tableCell"] = Field(default="tableCell")
    attrs: TableCellAttrs = Field(default=TableCellAttrs())
    content: list[Annotated["Block", Field(discriminator="type")]] = Field(default=[])

    def get_prompt_fields(self):
        paragraphs = filter(is_paragraph, self.content)
        prompt_fields: list[PromptField] = []
        return reduce(lambda x, y: x + y.get_prompt_fields(), paragraphs, prompt_fields)

    def get_markdown(self):
        return "".join(map(lambda x: etree.tostring(x.get_html()).decode(), self.content))

    def get_html(self, with_id: bool = True) -> _Element:
        attribs: dict[str, str] = {}
        if css := self.attrs.get_css():
            attribs["style"] = "; ".join(css)
        if colwidth := self.attrs.colwidth:
            attribs["colwidth"] = ",".join(map(str, colwidth))
        if self.attrs.rowspan:
            attribs["rowspan"] = str(self.attrs.rowspan)
        if self.attrs.colspan:
            attribs["colspan"] = str(self.attrs.colspan)

        return E.td(*map(lambda x: x.get_html(with_id), self.content), **attribs)

    def cleanup(self):
        self.attrs = TableCellAttrs.model_validate(self.attrs.model_dump(exclude_none=True))
        for block in self.content:
            block.cleanup()


class TableRow(CustomModel):
    class Attrs(CustomModel):
        id: str | None = Field(default_factory=lambda: generate(size=8))
        height: Annotated[
            int | float | None,
            BeforeValidator(empty_to_none),
            AfterValidator(normalize_number),
        ] = Field(default=None)

        def get_css(self):
            styles: list[str] = []
            if self.height:
                styles.append(f"height: {self.height}px")
            return "; ".join(styles)

    type: Literal["tableRow"] = Field(default="tableRow")
    attrs: Attrs = Field(default=Attrs())
    content: list[Annotated[TableHeader | TableCell, Field(discriminator="type")]] = Field(default=[])

    def get_markdown(self):
        return "| " + " | ".join(map(lambda x: x.get_markdown(), self.content)) + " |"

    def get_html(self, with_id: bool = True):
        attribs: dict[str, str] = {}
        if css := self.attrs.get_css():
            attribs["style"] = css
        if self.attrs.id:
            attribs["id"] = self.attrs.id

        return E.tr(*map(lambda x: x.get_html(with_id), self.content), **attribs)

    def cleanup(self):
        for block in self.content:
            block.cleanup()


class TableAttrs(CustomModel):
    id: str | None = Field(default_factory=lambda: generate(size=8))
    leftIndent: Annotated[
        int | float | None,
        BeforeValidator(empty_to_none),
        AfterValidator(normalize_number),
    ] = Field(default=None)
    borderTop: Border | None = Field(default=None)
    borderBottom: Border | None = Field(default=None)
    borderLeft: Border | None = Field(default=None)
    borderRight: Border | None = Field(default=None)
    borderInsideH: Border | None = Field(default=None)
    borderInsideV: Border | None = Field(default=None)

    def get_css(self):
        styles: list[str] = []
        if self.leftIndent:
            styles.append(f"margin-left: {self.leftIndent}pt")
        if self.borderTop:
            styles.append(f"--border-top: {self.borderTop.get_html()}")
        if self.borderBottom:
            styles.append(f"--border-bottom: {self.borderBottom.get_html()}")
        if self.borderLeft:
            styles.append(f"--border-left: {self.borderLeft.get_html()}")
        if self.borderRight:
            styles.append(f"--border-right: {self.borderRight.get_html()}")
        if self.borderInsideH:
            styles.append(f"--border-inside-h: {self.borderInsideH.get_html()}")
        if self.borderInsideV:
            styles.append(f"--border-inside-v: {self.borderInsideV.get_html()}")
        return "; ".join(styles)


class Table(CustomModel):
    type: Literal["table"] = Field(default="table")
    attrs: TableAttrs = Field(default_factory=lambda: TableAttrs())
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

    def get_html(self, with_id: bool = True):
        attribs: dict[str, str] = {}
        if with_id and self.attrs.id:
            attribs["id"] = self.attrs.id
        if css := self.attrs.get_css():
            attribs["style"] = css
        return E.table(*map(lambda x: x.get_html(with_id), self.content), **attribs)

    def cleanup(self):
        self.attrs = TableAttrs.model_validate(self.attrs.model_dump(exclude_none=True))
        for block in self.content:
            block.cleanup()


class Heading(CustomModel):
    class Attrs(BlockStyleAttrs):
        level: Literal[1, 2, 3, 4, 5, 6]

    type: Literal["heading"] = Field(default="heading")
    attrs: Attrs = Field(default=Attrs(level=1))
    content: list[Annotated["Inline | PromptField", Field(discriminator="type")]] = Field(
        default=[], exclude_if=lambda v: not v
    )

    def get_prompt_fields(self):
        return list(filter(is_prompt_field, self.content))

    def get_markdown(self):
        return "\n".join(
            map(
                lambda x: ("#" * self.attrs.level) + " " + x.get_markdown(),
                self.content,
            )
        )

    def get_html(self, with_id: bool = True):
        headings = [E.h1, E.h2, E.h3, E.h4, E.h5, E.h6]
        attribs: dict[str, str] = {}
        if with_id and self.attrs.id:
            attribs["id"] = self.attrs.id
        if css := self.attrs.get_css():
            attribs["style"] = css
        return headings[self.attrs.level - 1](*map(lambda x: x.get_html(), self.content), **attribs)

    def cleanup(self):
        for inline in self.content:
            if inline.type != "text":
                continue
            filtered = list(filter(lambda x: x.type == "textStyle", inline.marks))
            if not filtered:
                continue
            (text_style,) = filtered
            text_style = cast(TextStyle, text_style)
            for key in text_style.attrs.model_fields_set:
                if getattr(text_style.attrs, key) == getattr(self.attrs, key):
                    setattr(text_style.attrs, key, None)
            if not text_style.attrs.model_dump(exclude_none=True):
                inline.marks = list(filter(lambda x: x.type != "textStyle", inline.marks))

        # merge consequent text nodes with same marks
        new_content: list[Inline | PromptField] = []
        if self.content:
            new_content.append(self.content[0])
        for i in range(1, len(self.content)):
            inline = self.content[i]
            if inline.type != "text":
                new_content.append(inline)
                continue
            prev_inline = new_content[-1]
            if prev_inline.type != "text":
                new_content.append(inline)
                continue
            if prev_inline.marks == inline.marks:
                prev_inline.text += inline.text
            else:
                new_content.append(inline)

        # and remove empty text nodes (because prosemirror does that)
        self.content = list(filter(lambda x: x.type != "text" or x.text, new_content))
        self.attrs = self.Attrs.model_validate(self.attrs.model_dump(exclude_none=True))


class BlockquoteAttrs(CustomModel):
    id: str | None = Field(default_factory=lambda: generate(size=8))


class Blockquote(CustomModel):
    type: Literal["blockquote"] = Field(default="blockquote")
    attrs: BlockquoteAttrs = Field(default_factory=lambda: BlockquoteAttrs())

    content: list[Annotated["Block", Field(discriminator="type")]]

    def get_prompt_fields(self):
        paragraphs = filter(is_paragraph, self.content)
        prompt_fields: list[PromptField] = []
        return reduce(lambda x, y: x + y.get_prompt_fields(), paragraphs, prompt_fields)

    def get_markdown(self) -> str:
        return "\n".join(map(lambda x: "> " + x.get_markdown(), self.content))

    def get_html(self, with_id: bool = True) -> _Element:
        attribs: dict[str, str] = {}
        if with_id and self.attrs.id:
            attribs["id"] = self.attrs.id
        return E.blockquote(*map(lambda x: x.get_html(with_id), self.content), **attribs)

    def cleanup(self):
        for block in self.content:
            block.cleanup()


class Image(CustomModel):
    class Attrs(CustomModel):
        model_config = {"extra": "ignore"}

        key: str
        src: str | None = Field(default=None)
        alt: str | None = Field(default=None)
        title: str | None = Field(default=None)
        wrapStyle: Literal["inline"] | None = Field(default=None)
        # these units are in cms
        marginTop: float = Field(default=0)
        marginBottom: float = Field(default=0)
        marginLeft: float = Field(default=0)
        marginRight: float = Field(default=0)
        # these units are in px
        height: int | None = Field(default=None)
        width: int | None = Field(default=None)
        top: int | None = Field(default=None)
        left: int | None = Field(default=None)
        # these units are in %
        offsetTop: float | int | None = Field(default=None)
        offsetLeft: float | int | None = Field(default=None)

        def get_html(self):
            attrs = {"data-key": self.key}
            for field in self.model_fields_set:
                if val := getattr(self, field):
                    attrs[field.lower()] = str(val)
            return attrs

    type: Literal["image"] = Field(default="image")
    attrs: Attrs

    def get_markdown(self):
        return f'![{self.attrs.alt}](# "{self.attrs.title}")'

    def get_html(self, _with_id: bool = True):
        return E.img(**self.attrs.get_html())

    def cleanup(self):
        pass


class HorizontalRule(CustomModel):
    type: Literal["horizontalRule"] = Field(default="horizontalRule")

    def get_markdown(self):
        return "---"

    def get_html(self, _with_id: bool = True):
        return E.hr()

    def cleanup(self):
        pass


# class Page(CustomModel):
#     class Attrs(CustomModel):
#         pageHeight: float = Field(default=29.7)
#         pageWidth: float = Field(default=21)
#         marginTop: float = Field(default=2.54)
#         marginBottom: float = Field(default=2.54)
#         marginLeft: float = Field(default=2.54)
#         marginRight: float = Field(default=2.54)
#
#         def get_html(self):
#             return {
#                 "data-page-height": str(self.pageHeight),
#                 "data-page-width": str(self.pageWidth),
#                 "data-margin-top": str(self.marginTop),
#                 "data-margin-bottom": str(self.marginBottom),
#                 "data-margin-left": str(self.marginLeft),
#                 "data-margin-right": str(self.marginRight),
#             }
#
#     type: Literal["page"] = Field(default="page")
#     attrs: Attrs = Field(default=Attrs())
#     content: list[Annotated["Block", Field(discriminator="type")]] = Field(default=[])
#
#     def get_prompt_fields(self):
#         paragraphs = filter(is_paragraph, self.content)
#         prompt_fields: list[PromptField] = []
#         return reduce(lambda x, y: x + y.get_prompt_fields(), paragraphs, prompt_fields)
#
#     def get_markdown(self):
#         return "\n".join(map(lambda x: x.get_markdown(), self.content))
#
#     def get_html(self, with_id: bool = True):
#         return E.div(*map(lambda x: x.get_html(with_id), self.content), **self.attrs.get_html())
#
#     def normalize_indentation(self):
#         for node in self.content:
#             if node.type == "bulletList" or node.type == "orderedList":
#                 node.normalize_indentation(ListItem.Attrs(leftIndent=0))
#
#     def cleanup(self):
#         for block in self.content:
#             block.cleanup()


class Document(CustomModel):
    class Attrs(CustomModel):
        pageHeight: float = Field(default=29.7)
        pageWidth: float = Field(default=21)
        marginTop: float = Field(default=2.54)
        marginBottom: float = Field(default=2.54)
        marginLeft: float = Field(default=2.54)
        marginRight: float = Field(default=2.54)

        def get_html(self):
            return {
                "data-page-height": str(self.pageHeight),
                "data-page-width": str(self.pageWidth),
                "data-margin-top": str(self.marginTop),
                "data-margin-bottom": str(self.marginBottom),
                "data-margin-left": str(self.marginLeft),
                "data-margin-right": str(self.marginRight),
            }

    type: Literal["doc"] = Field(default="doc")
    attrs: Attrs = Field(default=Attrs())
    content: list[Annotated["Block", Field(discriminator="type")]] = Field(default=[])

    def get_prompt_fields(self):
        prompt_fields: list[PromptField] = []
        return reduce(lambda x, y: x + y.get_prompt_fields(), self.content, prompt_fields)

    def get_markdown(self):
        if self.content:
            return "\n".join(map(lambda x: x.get_markdown(), self.content))
        return "empty content"

    def get_html(self, with_id: bool = True):
        return E.div(*map(lambda x: x.get_html(with_id), self.content), **self.attrs.get_html())

    def normalize_indentation(self):
        for node in self.content:
            if node.type == "bulletList" or node.type == "orderedList":
                node.normalize_indentation(ListItem.Attrs(leftIndent=0))

    def cleanup(self):
        for node in self.content:
            node.cleanup()


class Generation(CustomModel):
    content: Annotated["Block | Inline", Field(discriminator="type")]


Inline = Text | Tab | HardBreak | Image | Signature

Block = Paragraph | Table | BulletList | OrderedList | Heading | Blockquote | HorizontalRule
