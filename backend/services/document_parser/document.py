from typing import TYPE_CHECKING, Literal, override

from models.tiptap.marks import Bold, Italic, Link, Marks, Strike, TextStyle, Underline
from models.tiptap.node import (
    BlockStyleAttrs,
    Document,
    Heading,
    ListItem,
    Page,
    Paragraph,
    Table,
    TableCell,
    TableCellAttr,
    TableRow,
    Text,
)
from services.document_parser.registry import WordNSElement, w, word_element
from utils.pydantic import CustomModel

if TYPE_CHECKING:
    from services.document_parser.parser import DocumentContext

truthy_map = {"none": False, "0": False, "1": True, "single": True}


@word_element
class document(WordNSElement):
    """
    Document
    http://officeopenxml.com/WPdocument.php
    """

    @property
    def children(self) -> list["body"]:
        return self.getchildren()

    @override
    def to_tiptap(self, context: "DocumentContext") -> Document:
        document = Document()
        for child in self.children:
            document.content.append(child.to_tiptap(context))
        return document


@word_element
class body(WordNSElement):
    """
    Body
    http://officeopenxml.com/WPdocument.php
    """

    @property
    def children(self) -> list["p | tbl | sdt"]:
        return list(filter(lambda x: not isinstance(x, sectPr), self.getchildren()))

    @property
    def properties(self):
        assert isinstance(self.sectPr, sectPr)
        return self.sectPr

    @override
    def to_tiptap(self, context: "DocumentContext") -> Page:
        attrs = self.properties.to_tiptap(context)
        page = Page(attrs=attrs)
        for child in self.children:
            if node := child.to_tiptap(context):
                if isinstance(node, list):
                    page.content.extend(node)
                elif isinstance(node, ListItem):
                    assert isinstance(child.properties, pPr) and child.properties.list is not None
                    num_id = child.properties.list.num_id
                    level = child.properties.list.level
                    context.handle_list_item(page, num_id, level, node)
                else:
                    page.content.append(node)
        return page


@word_element
class p(WordNSElement):
    """
    Paragraph
    http://officeopenxml.com/WPparagraph.php
    """

    @property
    def children(self) -> list["r | hyperlink"]:
        runs = list(filter(lambda x: x.__class__.__name__ in {"r", "hyperlink"}, self.getchildren()))
        return runs

    @property
    def properties(self):
        if hasattr(self, "pPr"):
            assert isinstance(self.pPr, pPr)
            return self.pPr

    @override
    def to_tiptap(self, context: "DocumentContext"):
        attrs = BlockStyleAttrs()
        text_attrs = TextStyle.Attrs()
        if self.properties is not None:
            text_attrs, attrs = self.properties.to_tiptap(context)
        node = Paragraph(attrs=attrs)
        if self.properties is not None:
            if level := self.properties.heading_level:
                heading_attrs = attrs.model_dump()
                heading_attrs["level"] = level
                node = Heading(attrs=Heading.Attrs.model_validate(heading_attrs))
        for run in self.children:
            if text := run.to_tiptap(context):
                if text.marks:
                    text_style = text.marks.pop()
                    if isinstance(text_style, TextStyle):
                        merged_attrs = text_attrs.model_dump(exclude_none=True) | text_style.attrs.model_dump(
                            exclude_none=True
                        )
                        text_style.attrs = TextStyle.Attrs.model_validate(merged_attrs)
                    text.marks.append(text_style)
                else:
                    text.marks.append(TextStyle(attrs=text_attrs))
                node.content.append(text)

        if self.properties is not None and self.properties.list is not None:
            paragraph = Paragraph(content=node.content)
            return ListItem(attrs=attrs, content=[paragraph])
        return node


@word_element("pPr")
class pPr(WordNSElement):
    """
    Paragraph Properties
    http://officeopenxml.com/WPparagraphProperties.php
    """

    text_align_map = {
        "start": "left",
        "end": "right",
        "both": "justify",
        "distribute": "justify",
    }

    @override
    def to_tiptap(self, context: "DocumentContext"):
        attrs = BlockStyleAttrs(
            textAlign=self.text_align,
            afterSpacing=self.after_spacing,
            beforeSpacing=self.before_spacing,
            lineSpacing=self.line_spacing,
            leftIndent=self.left_indent,
            rightIndent=self.right_indent,
            firstLineIndent=self.first_line_indent,
        )

        text_attrs = TextStyle.Attrs()

        if context.merge_styles:
            # Merge styles in following order:
            # doc defaults > predefined > local paragraph > local run
            context.merge_styles = False
            run_styles, block_styles = context.styles.paragraph_defaults.to_tiptap(context)
            run_styles = run_styles.model_dump(exclude_none=True)
            block_styles = block_styles.model_dump(exclude_none=True)
            run_styles |= context.styles.run_defaults.to_tiptap(context).attrs.model_dump(exclude_none=True)
            style = context.styles.get_by_id(self.style)
            if style is not None:
                if style.paragraph is not None:
                    run, block = style.paragraph.to_tiptap(context)
                    run_styles |= run.model_dump(exclude_none=True)
                    block_styles |= block.model_dump(exclude_none=True)
                if style.run is not None:
                    run_styles |= style.run.to_tiptap(context).attrs.model_dump(exclude_none=True)
            context.merge_styles = True
            block_styles |= attrs.model_dump(exclude_none=True)
            text_attrs = TextStyle.Attrs.model_validate(run_styles)
            attrs = BlockStyleAttrs.model_validate(block_styles)

        if self.run is not None:
            run_styles = text_attrs.model_dump(exclude_none=True)
            run_styles |= self.run.to_tiptap(context).attrs.model_dump(exclude_none=True)
            text_attrs = TextStyle.Attrs.model_validate(run_styles)

        return text_attrs, attrs

    @property
    def style(self):
        if hasattr(self, "pStyle"):
            return self.pStyle.attrib.get(f"{{{w}}}val", "Normal")
        return "Normal"

    @property
    def heading_level(self) -> Literal[1, 2, 3, 4, 5, 6] | None:
        if style := self.style:
            if style.startswith("Heading"):
                return int(style.replace("Heading", ""))

    @property
    def indentation(self):
        if hasattr(self, "ind"):
            return self.ind

    @property
    def left_indent(self):
        if self.indentation is not None:
            left_indent = self.indentation.attrib.get(f"{{{w}}}left")
            if not left_indent:
                left_indent = self.indentation.attrib.get(f"{{{w}}}start")
            if left_indent:
                return float(left_indent) // 20

    @property
    def right_indent(self):
        if self.indentation is not None:
            right_indent = self.indentation.attrib.get(f"{{{w}}}right")
            if not right_indent:
                right_indent = self.indentation.attrib.get(f"{{{w}}}end")
            if right_indent:
                return float(right_indent) // 20

    @property
    def first_line_indent(self):
        if self.indentation is not None:
            first_line_indent = self.indentation.attrib.get(f"{{{w}}}hanging")
            if first_line_indent:
                first_line_indent = "-" + first_line_indent
            if not first_line_indent:
                first_line_indent = self.indentation.attrib.get(f"{{{w}}}firstLine")
            if first_line_indent:
                return float(first_line_indent) // 20

    @property
    def text_align(self) -> Literal["left", "right", "center", "justify"]:
        if hasattr(self, "jc"):
            val = self.jc.attrib.get(f"{{{w}}}val")
            if not val:
                return "left"
            return self.text_align_map.get(val, val)
        else:
            return "left"

    @property
    def before_spacing(self):
        if hasattr(self, "spacing"):
            before = self.spacing.attrib.get(f"{{{w}}}before", "0")
            return int(before) // 20

    @property
    def after_spacing(self):
        if hasattr(self, "spacing"):
            after = self.spacing.attrib.get(f"{{{w}}}after", "0")
            return int(after) // 20

    @property
    def line_spacing(self):
        if hasattr(self, "spacing"):
            line = self.spacing.attrib.get(f"{{{w}}}line")
            line_rule = self.spacing.attrib.get(f"{{{w}}}lineRule", "auto")
            if not line:
                return None
            if line_rule == "auto":
                return round(float(line) / 240, 2)

    @property
    def list(self):
        if hasattr(self, "numPr"):
            assert isinstance(self.numPr, numPr)
            return self.numPr

    @property
    def run(self):
        if hasattr(self, "rPr"):
            assert isinstance(self.rPr, rPr)
            return self.rPr


@word_element
class sectPr(WordNSElement):
    """
    Section Properties
    http://officeopenxml.com/WPsection.php
    """

    @override
    def to_tiptap(self, context: "DocumentContext") -> Page.Attrs:
        attrs = Page.Attrs()
        margin_top = self.pgMar.get(f"{{{w}}}top", "0")
        attrs.marginBottom = int(margin_top) // 20
        margin_right = self.pgMar.get(f"{{{w}}}top", "0")
        attrs.marginBottom = int(margin_right) // 20
        margin_bottom = self.pgMar.get(f"{{{w}}}bottom", "0")
        attrs.marginBottom = int(margin_bottom) // 20
        margin_left = self.pgMar.get(f"{{{w}}}left", "0")
        attrs.marginBottom = int(margin_left) // 20
        return attrs


@word_element
class tbl(WordNSElement):
    """
    Table
    http://officeopenxml.com/WPtable.php
    """

    @property
    def rows(self) -> list["tr"]:
        return filter(lambda x: isinstance(x, tr), self.getchildren())

    @override
    def to_tiptap(self, context: "DocumentContext"):
        table = Table()
        for row in self.rows:
            table.content.append(row.to_tiptap(context))
        return table


@word_element
class tr(WordNSElement):
    """
    Table Row
    http://officeopenxml.com/WPtable.php
    """

    @property
    def cells(self) -> list["tc"]:
        return filter(lambda x: isinstance(x, tc), self.getchildren())

    @override
    def to_tiptap(self, context: "DocumentContext"):
        table_row = TableRow()
        for cell in self.cells:
            table_row.content.append(cell.to_tiptap(context))
        return table_row


@word_element
class tc(WordNSElement):
    """
    Table Cell
    http://officeopenxml.com/WPtable.php
    """

    @property
    def properties(self):
        assert isinstance(self.tcPr, tcPr)
        return self.tcPr

    @property
    def paragraph(self):
        assert isinstance(self.p, p)
        return self.p

    @override
    def to_tiptap(self, context: "DocumentContext"):
        attrs = TableCellAttr(colspan=self.properties.colspan, rowspan=self.properties.rowspan)
        table_cell = TableCell(attrs=attrs)
        node = self.paragraph.to_tiptap(context)
        if isinstance(node, ListItem):
            assert isinstance(self.paragraph.properties, pPr) and self.paragraph.properties.list is not None
            num_id = self.paragraph.properties.list.num_id
            level = self.paragraph.properties.list.level
            context.handle_list_item(table_cell, num_id, level, node)
        else:
            table_cell.content.append(node)
        return table_cell


@word_element
class tcPr(WordNSElement):
    """
    Table Cell Properties
    http://officeopenxml.com/WPtableCellProperties.php
    """

    @property
    def colspan(self):
        colspan = "1"
        if hasattr(self, "gridSpan"):
            colspan = self.gridSpan.attrib.get(f"{{{w}}}val", "1")
        return int(colspan)

    @property
    def rowspan(self):
        # TODO
        """use [vMerge](http://officeopenxml.com/WPtableGrid.php) later to calculate somehow"""
        return 1

    @property
    def width(self):
        """It can be either % or pt"""
        if hasattr(self, "tcW"):
            value = self.tcW.attrib.get(f"{{{w}}}w")
            if not value or value.endswith("%"):
                return value
            value_type = self.tcW.attrib.get(f"{{{w}}}type")
            if value_type == "dxa":
                return int(value) / 20
            if value_type == "pct":
                return f"{int(value) / 50}%"

    @property
    def vertical_align(self):
        """It can be top, center or bottom"""
        if hasattr(self, "vAlign"):
            return self.vAlign.attrib.get(f"{{{w}}}val")


@word_element
class sdt(WordNSElement):
    """https://learn.microsoft.com/en-us/office/dev/add-ins/word/create-better-add-ins-for-word-with-office-open-xml#work-with-content-controls"""

    @override
    def to_tiptap(self, context: "DocumentContext"):
        tiptap: list[CustomModel] = []
        for node in self.sdtContent.getchildren():
            assert isinstance(node, WordNSElement)
            if tiptap_node := node.to_tiptap(context):
                tiptap.append(tiptap_node)
        return tiptap


@word_element
class numPr(WordNSElement):
    """
    Numbering Properties
    """

    @property
    def level(self):
        lvl = self.ilvl.attrib.get(f"{{{w}}}val")
        assert lvl is not None
        return int(lvl)

    @property
    def num_id(self):
        num_id = self.numId.attrib.get(f"{{{w}}}val")
        assert num_id is not None
        return int(num_id)


@word_element
class r(WordNSElement):
    """
    Run
    http://officeopenxml.com/WPtext.php
    """

    @property
    def properties(self):
        if hasattr(self, "rPr"):
            assert isinstance(self.rPr, rPr)
            return self.rPr

    @override
    def to_tiptap(self, context: "DocumentContext"):
        marks: list[Marks] = []
        if self.properties is not None:
            marks = self.properties.tiptap_marks.copy()
            marks.append(self.properties.to_tiptap(context))
        if hasattr(self, "t") and self.t.text:
            text = Text(text=self.t.text, marks=marks)
            return text


@word_element
class hyperlink(WordNSElement):
    """
    Link
    http://officeopenxml.com/WPtext.php
    """

    @override
    def to_tiptap(self, context: "DocumentContext"):
        link_mark = Link()
        assert isinstance(self.r, r)
        text = self.r.to_tiptap(context)
        if text is not None:
            text.marks.append(link_mark)
            return text


@word_element
class rPr(WordNSElement):
    """
    Run Properties
    http://officeopenxml.com/WPtextFormatting.php
    """

    @property
    def family(self):
        if hasattr(self, "rFonts"):
            return self.rFonts.attrib.get(f"{{{w}}}ascii")

    @property
    def size(self):
        if hasattr(self, "sz"):
            if size := self.sz.attrib.get(f"{{{w}}}val"):
                return int(size) // 2

    @property
    def color_(self):
        if hasattr(self, "color"):
            if color := self.color.attrib.get(f"{{{w}}}val"):
                return "#" + color

    @override
    def to_tiptap(self, context: "DocumentContext"):
        text_style = TextStyle(
            attrs=TextStyle.Attrs(
                fontFamily=self.family,
                fontSize=self.size,
                color=self.color_,
            )
        )
        if context.merge_styles:
            context.merge_styles = False
            default_text_attrs = context.styles.run_defaults.to_tiptap(context).attrs.model_dump(exclude_none=True)
            context.merge_styles = True
            return TextStyle(
                attrs=TextStyle.Attrs.model_validate(
                    default_text_attrs | text_style.attrs.model_dump(exclude_none=True)
                )
            )
        return text_style

    @property
    def tiptap_marks(self):
        marks: list[Marks] = []
        if hasattr(self, "i") and truthy_map[self.i.attrib.get(f"{{{w}}}val", "1")]:
            marks.append(Italic())
        if hasattr(self, "b") and truthy_map[self.b.attrib.get(f"{{{w}}}val", "1")]:
            marks.append(Bold())
        if hasattr(self, "strike") and truthy_map[self.strike.attrib.get(f"{{{w}}}val", "1")]:
            marks.append(Strike())
        if hasattr(self, "u") and truthy_map[self.u.attrib.get(f"{{{w}}}val", "1")]:
            marks.append(Underline())
        return marks
