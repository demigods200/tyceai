import logging
from typing import TYPE_CHECKING, Literal, TypeGuard, cast, override

from langcodes import Language, data_dicts
from logfire import no_auto_trace
from lxml import etree
from lxml.objectify import ObjectifiedElement

from app.models.tiptap.marks import (
    Bold,
    Highlight,
    Italic,
    Link,
    Marks,
    Strike,
    Subscript,
    Superscript,
    TextStyle,
    Underline,
)
from app.models.tiptap.node import (
    Block,
    BlockStyleAttrs,
    Border,
    Document,
    HardBreak,
    Heading,
    Image,
    Inline,
    ListItem,
    Paragraph,
    Tab,
    Table,
    TableAttrs,
    TableCell,
    TableCellAttrs,
    TableRow,
    Text,
)
from app.services.document_parser.registry import PictureNSElement, WordNSElement, namespaces, picture_element
from app.services.document_parser.registry import r as rel
from app.services.document_parser.registry import w, word_element
from app.services.document_parser.units import (
    emu_to_centimeters,
    emu_to_pixels,
    twips_to_centimeters,
    twips_to_pixels,
    twips_to_pt,
)

logger = logging.getLogger(__name__)

if TYPE_CHECKING:
    from app.services.document_parser.context import DocumentContext


@no_auto_trace
@word_element
class document(WordNSElement):
    """
    Document
    http://officeopenxml.com/WPdocument.php
    """

    @override
    def to_tiptap(self, context: "DocumentContext") -> Document:
        if not isinstance(self.body, body):
            raise Exception("Document body not found")

        document = self.body.to_tiptap(context)
        document.normalize_indentation()
        document.cleanup()
        return document


@no_auto_trace
@word_element
class body(WordNSElement):
    """
    Body
    http://officeopenxml.com/WPdocument.php
    """

    @property
    def children(self):
        def is_parsable_child(x: ObjectifiedElement) -> TypeGuard["p | tbl | sdt"]:
            return isinstance(x, (p, tbl, sdt))

        return list(filter(is_parsable_child, self.getchildren()))

    @property
    def properties(self):
        assert isinstance(self.sectPr, sectPr)
        return self.sectPr

    @override
    def to_tiptap(self, context: "DocumentContext") -> Document:
        # page = Page()
        document = Document()
        context.root = document
        for child in self.children:
            if node := child.to_tiptap(context):
                if (
                    isinstance(node, (Paragraph, ListItem))
                    and child.properties is not None
                    and child.properties.is_deleted
                ):
                    # This content was deleted.
                    continue
                if isinstance(node, list):
                    document.content.extend(node)
                elif isinstance(node, ListItem):
                    assert isinstance(child.properties, pPr)
                    num_id = level = None
                    if child.properties.list is not None:
                        num_id = child.properties.list.num_id
                        level = child.properties.list.level
                    else:
                        list_attr = context.get_style(child.properties.style).get("list")
                        if list_attr:
                            num_id = list_attr["num_id"]
                            level = list_attr["lvl"]
                    if num_id is not None and level is not None:
                        context.handle_list_item(num_id, level, node, document)
                else:
                    context.clear_list_node_cache(None)
                    context.clear_list_level_cache(None)
                    document.content.append(node)
        self.properties.to_tiptap(context)
        return document


@no_auto_trace
@word_element
class p(WordNSElement):
    """
    Paragraph
    http://officeopenxml.com/WPparagraph.php
    """

    @property
    def children(self):
        runs = list(filter(lambda x: isinstance(x, (r, hyperlink)), self.getchildren()))
        return cast(list["r | hyperlink"], runs)

    @property
    def properties(self):
        if hasattr(self, "pPr"):
            assert isinstance(self.pPr, pPr)
            return self.pPr

    @override
    def to_tiptap(self, context: "DocumentContext"):
        attrs = BlockStyleAttrs()
        if self.properties is not None:
            if self.properties.list is not None:
                # Ignore default paragraph properties for list items
                context.no_defaults = True
            attrs = self.properties.to_tiptap(context)
            context.no_defaults = False
        elif context.styles.paragraph_defaults is not None:
            attrs = context.styles.paragraph_defaults.to_tiptap(context)
            if context.no_defaults:
                attrs.afterSpacing = 0
                attrs.lineSpacing = 1
        node = Paragraph(attrs=attrs)
        if self.properties is not None:
            if level := self.properties.heading_level:
                heading_attrs = Heading.Attrs.from_(attrs, level=level)
                node = Heading(attrs=heading_attrs)
        for run in self.children:
            node.content.extend(run.to_tiptap(context))

        if self.properties is not None:
            list_attr = context.get_style(self.properties.style).get("list")
            if self.properties.list is not None or list_attr:
                paragraph = Paragraph(content=node.content, attrs=attrs)
                list_attrs = ListItem.Attrs.from_(attrs, absoluteLeftIndent=attrs.leftIndent)
                return ListItem(attrs=list_attrs, content=[paragraph])

        has_content = list(filter(lambda x: x.type != "text" or bool(x.text.strip()), node.content))
        if not has_content:
            node.content = []
        return node


@no_auto_trace
@word_element
class pPr(WordNSElement):
    """
    Paragraph Properties
    http://officeopenxml.com/WPparagraphProperties.php
    """

    text_align_map: dict[str, str] = {
        "start": "left",
        "end": "right",
        "both": "justify",
        "distribute": "justify",
    }

    @property
    def is_deleted(self):
        return self.run is not None and hasattr(self.run, "del")

    @property
    def page_properties(self):
        if hasattr(self, "sectPr"):
            assert isinstance(self.sectPr, sectPr)
            return self.sectPr

    @override
    def to_tiptap(self, context: "DocumentContext"):
        attrs = BlockStyleAttrs(lineSpacing=self.line_spacing)

        if self.text_align is not None:
            attrs.textAlign = self.text_align
        if self.after_spacing is not None:
            attrs.afterSpacing = self.after_spacing
        if self.before_spacing is not None:
            attrs.beforeSpacing = self.before_spacing
        if self.left_indent is not None:
            attrs.leftIndent = self.left_indent
        if self.first_line_indent is not None:
            attrs.firstLineIndent = self.first_line_indent
        if self.right_indent is not None:
            attrs.rightIndent = self.right_indent

        attrs.merge_with(context.get_style(self.style)["block"], ignore_existing_value=False)

        if self.run is not None:
            run_attrs = BlockStyleAttrs.from_(self.run.to_tiptap(context).attrs)
            attrs = run_attrs.merge_with(attrs)

        if self.page_properties is not None:
            self.page_properties.to_tiptap(context)

        return attrs

    @property
    def style(self):
        if hasattr(self, "pStyle"):
            return self.pStyle.attrib.get(f"{{{w}}}val", "Normal")
        return "Normal"

    @property
    def heading_level(self) -> Literal[1, 2, 3, 4, 5, 6] | None:
        if style := self.style:
            if style.startswith("Heading"):
                try:
                    level = int(style.replace("Heading", "") or "1")
                    if level > 6 or level < 1:
                        return None
                    return level  # pyright: ignore[reportReturnType]
                except ValueError:
                    return None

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
            if left_indent is not None:
                return twips_to_pt(float(left_indent))

    @property
    def right_indent(self):
        if self.indentation is not None:
            right_indent = self.indentation.attrib.get(f"{{{w}}}right")
            if not right_indent:
                right_indent = self.indentation.attrib.get(f"{{{w}}}end")
            if right_indent is not None:
                return twips_to_pt(float(right_indent))

    @property
    def first_line_indent(self):
        # TODO: Maybe count tabs as first_line_indent?
        # More Info: http://officeopenxml.com/WPtab.php
        first_line_indent = None
        if self.indentation is not None:
            first_line_indent = self.indentation.attrib.get(f"{{{w}}}hanging")
            if first_line_indent is None:
                first_line_indent = self.indentation.attrib.get(f"{{{w}}}firstLine")
                if first_line_indent is not None:
                    first_line_indent = "-" + first_line_indent

        if first_line_indent is not None:
            return twips_to_pt(float(first_line_indent))

    @property
    def text_align(self) -> Literal["left", "right", "center", "justify"] | None:
        if hasattr(self, "jc"):
            val = self.jc.attrib.get(f"{{{w}}}val")
            if not val:
                return None
            return self.text_align_map.get(val, val)  # pyright: ignore[reportReturnType]

    @property
    def before_spacing(self):
        if hasattr(self, "spacing"):
            before = self.spacing.attrib.get(f"{{{w}}}before", "0")
            return twips_to_pt(float(before))

    @property
    def after_spacing(self):
        if hasattr(self, "spacing"):
            after = self.spacing.attrib.get(f"{{{w}}}after", "0")
            return twips_to_pt(float(after))

    @property
    def line_spacing(self):
        if hasattr(self, "spacing"):
            line = self.spacing.attrib.get(f"{{{w}}}line")
            line_rule = self.spacing.attrib.get(f"{{{w}}}lineRule", "auto")
            if not line:
                return 1
            if line_rule == "auto":
                return round(float(line) / 240, 2)
        return 1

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


@no_auto_trace
@word_element
class sectPr(WordNSElement):
    """
    Section Properties
    http://officeopenxml.com/WPsection.php
    """

    @override
    def to_tiptap(self, context: "DocumentContext"):
        attrs = Document.Attrs()
        if hasattr(self, "pgMar"):
            margin_top = self.pgMar.get(f"{{{w}}}top", "0")
            attrs.marginTop = twips_to_centimeters(float(margin_top))
            margin_right = self.pgMar.get(f"{{{w}}}right", "0")
            attrs.marginRight = twips_to_centimeters(float(margin_right))
            margin_bottom = self.pgMar.get(f"{{{w}}}bottom", "0")
            attrs.marginBottom = twips_to_centimeters(float(margin_bottom))
            margin_left = self.pgMar.get(f"{{{w}}}left", "0")
            attrs.marginLeft = twips_to_centimeters(float(margin_left))

        if hasattr(self, "pgSz"):
            page_width = self.pgSz.get(f"{{{w}}}w", "0")
            attrs.pageWidth = twips_to_centimeters(float(page_width))
            page_height = self.pgSz.get(f"{{{w}}}h", "0")
            attrs.pageHeight = twips_to_centimeters(float(page_height))

        if context.root and "attrs" not in context.root.model_fields_set:
            context.root.attrs = attrs


@no_auto_trace
@word_element
class tbl(WordNSElement):
    """
    Table
    http://officeopenxml.com/WPtable.php
    """

    @property
    def rows(self):
        def is_table_row(x: ObjectifiedElement) -> TypeGuard["tr"]:
            return isinstance(x, tr)

        return list(filter(is_table_row, self.getchildren()))

    @property
    def table_grid(self) -> list[int]:
        def grid_col_to_pixels(x: str) -> int:
            return round(twips_to_pixels(float(x)))

        return list(
            map(
                grid_col_to_pixels,
                self.xpath("w:tblGrid/w:gridCol/@w:w", namespaces=namespaces),
            )
        )

    @property
    def properties(self):
        if hasattr(self, "tblPr"):
            assert isinstance(self.tblPr, tblPr)
            return self.tblPr

    def _count_vertical_merge(self, i: int, j: int):
        # Count vMerge cells for given row and column
        vmerge = 1
        for r in self.rows[i + 1 :]:
            temp = 0
            for c in r.cells:
                if temp != j:
                    temp += c.properties.colspan
                    continue
                if c.properties.vertical_merge == "restart":
                    return vmerge
                if c.properties.vertical_merge != "continue":
                    break
                vmerge += 1
                temp += c.properties.colspan
        return vmerge

    def _get_rowspans(self):
        # Calculate row span across rows using vMerge property
        rowspans: list[list[int]] = []
        for i, row in enumerate(self.rows):
            rowspans.append([])
            j = 0
            for cell in row.cells:
                if cell.properties.vertical_merge == "restart":
                    rowspans[i].append(self._count_vertical_merge(i, j))
                elif cell.properties.vertical_merge is None:
                    rowspans[i].append(1)
                j += cell.properties.colspan
        return rowspans

    def apply_rowspan(self, table: Table):
        spans = self._get_rowspans()

        # Assign rowspan to tableCell nodes
        for i, row in enumerate(table.content):
            for j, cell in enumerate(row.content):
                cell.attrs.rowspan = spans[i][j]
                j += cell.attrs.colspan
        return table

    def resolve_border_conflicts(self, table: Table):
        """http://officeopenxml.com/WPtableCellBorderConflicts.php"""
        for i, row in enumerate(table.content):
            for j, cell in enumerate(row.content):
                if cell.attrs.borderTop is None or cell.attrs.borderTop.width == 0:
                    if i == 0:
                        cell.attrs.borderTop = table.attrs.borderTop
                    else:
                        cell.attrs.borderTop = table.attrs.borderInsideH

                if cell.attrs.borderBottom is None or cell.attrs.borderBottom.width == 0:
                    if i == len(table.content) - 1:
                        cell.attrs.borderBottom = table.attrs.borderBottom
                    else:
                        cell.attrs.borderBottom = table.attrs.borderInsideH

                if cell.attrs.borderLeft is None or cell.attrs.borderLeft.width == 0:
                    if j == 0:
                        cell.attrs.borderLeft = table.attrs.borderLeft
                    else:
                        cell.attrs.borderLeft = table.attrs.borderInsideV

                if cell.attrs.borderRight is None or cell.attrs.borderRight.width == 0:
                    if j == len(row.content) - 1:
                        cell.attrs.borderRight = table.attrs.borderRight
                    else:
                        cell.attrs.borderRight = table.attrs.borderInsideV

    @override
    def to_tiptap(self, context: "DocumentContext"):
        table = Table()
        context.table_grid = self.table_grid
        for row in self.rows:
            table.content.append(row.to_tiptap(context))
        context.table_grid = None
        table = self.apply_rowspan(table)
        if self.properties is not None:
            table.attrs = self.properties.to_tiptap(context)
        self.resolve_border_conflicts(table)
        return table


@no_auto_trace
@word_element
class tblPr(WordNSElement):
    """
    Table Properties
    http://officeopenxml.com/WPtableProperties.php
    """

    @property
    def width(self):
        if not hasattr(self, "tblW"):
            return
        value = self.tblW.attrib.get(f"{{{w}}}w", "0")
        if value.endswith("%"):
            return value
        value_type = self.tblW.attrib.get(f"{{{w}}}type", "")
        match value_type:
            case "pct":
                return f"{float(value) / 50}%"
            case "dxa":
                return twips_to_pixels(float(value))
            case _:
                pass

    @property
    def look(self):
        """
        <w:tblLook w:val="04A0" w:firstRow="1" w:lastRow="0" w:firstColumn="1" w:lastColumn="0" w:noHBand="0" w:noVBand="1"/>
        """
        # NOTE: don't where this can be used right now. Properly parse it later
        if not hasattr(self, "tblLook"):
            return
        return {
            "first_row": False,
            "last_row": False,
            "first_column": False,
            "last_column": False,
            "no_horizontal_banding": False,
            "no_vertical_banding": False,
        }

    @property
    def cell_margin(self):
        if hasattr(self, "tblCellMar"):
            return self.tblCellMar

    @property
    def left_margin(self):
        if not hasattr(self, "cell_margin") or not self.cell_margin:
            return
        if not hasattr(self.cell_margin, "left"):
            return
        return twips_to_pixels(float(self.cell_margin.left.attrib.get(f"{{{w}}}w", "0")))

    @property
    def right_margin(self):
        if not hasattr(self, "cell_margin") or not self.cell_margin:
            return
        if not hasattr(self.cell_margin, "right"):
            return
        return twips_to_pixels(float(self.cell_margin.right.attrib.get(f"{{{w}}}w", "0")))

    @property
    def top_margin(self):
        if not hasattr(self, "cell_margin") or not self.cell_margin:
            return
        if not hasattr(self.cell_margin, "top"):
            return
        return twips_to_pixels(float(self.cell_margin.top.attrib.get(f"{{{w}}}w", "0")))

    @property
    def bottom_margin(self):
        if not hasattr(self, "cell_margin") or not self.cell_margin:
            return
        if not hasattr(self.cell_margin, "bottom"):
            return
        return twips_to_pixels(float(self.cell_margin.bottom.attrib.get(f"{{{w}}}w", "0")))

    @property
    def style(self):
        if hasattr(self, "tblStyle"):
            return self.tblStyle.attrib.get(f"{{{w}}}val", "Normal")
        return "Normal"

    @property
    def borders(self):
        if not hasattr(self, "tblBorders"):
            return
        assert isinstance(self.tblBorders, tblBorders)
        return self.tblBorders

    @property
    def indentation(self):
        if not hasattr(self, "tblInd"):
            return

        ind = self.tblInd.attrib.get(f"{{{w}}}w")
        ind_type = self.tblInd.attrib.get(f"{{{w}}}type")
        if not ind or ind_type in {"nil", "auto", "pct"}:
            return
        return twips_to_pt(float(ind))

    @override
    def to_tiptap(self, context: "DocumentContext") -> TableAttrs:
        table_attrs = TableAttrs()
        if self.indentation:
            table_attrs.leftIndent = self.indentation
        if self.borders is not None:
            table_attrs.merge_with(self.borders.to_tiptap(context))
        if self.style:
            table_attrs.merge_with(context.get_style(self.style)["table"], ignore_existing_value=False)
        return table_attrs


@no_auto_trace
@word_element
class tblPrEx(tblPr):
    pass


@no_auto_trace
@word_element
class tblBorders(WordNSElement):
    border_type_map: dict[str, str] = {"single": "solid", "nil": "none"}

    def get_border(self, element: ObjectifiedElement):
        border = Border()
        if color := element.attrib.get(f"{{{w}}}color"):
            if color == "auto":
                border.color = "#000000"
            else:
                border.color = "#" + color
        if width := element.attrib.get(f"{{{w}}}sz"):
            border.width = float(width) / 8
            # if border.width == 0:
            #     return 0
        if type_ := element.attrib.get(f"{{{w}}}val"):
            border.style = self.border_type_map.get(type_, type_)
        return border

    @property
    def top_(self):
        if not hasattr(self, "top"):
            return
        return self.get_border(self.top)

    @property
    def bottom_(self):
        if not hasattr(self, "bottom"):
            return
        return self.get_border(self.bottom)

    @property
    def left_(self):
        ele = None
        if hasattr(self, "left"):
            ele = self.left
        if hasattr(self, "start"):
            ele = self.start
        if ele is None:
            return
        return self.get_border(ele)

    @property
    def right_(self):
        ele = None
        if hasattr(self, "right"):
            ele = self.right
        if hasattr(self, "end"):
            ele = self.end
        if ele is None:
            return
        return self.get_border(ele)

    @property
    def inside_h(self):
        if not hasattr(self, "insideH"):
            return
        return self.get_border(self.insideH)

    @property
    def inside_v(self):
        if not hasattr(self, "insideV"):
            return
        return self.get_border(self.insideV)

    @override
    def to_tiptap(self, context: "DocumentContext"):
        border = TableAttrs(
            borderTop=self.top_,
            borderBottom=self.bottom_,
            borderLeft=self.left_,
            borderRight=self.right_,
            borderInsideH=self.inside_h,
            borderInsideV=self.inside_v,
        )
        return border


@no_auto_trace
@word_element
class tr(WordNSElement):
    """
    Table Row
    http://officeopenxml.com/WPtableRow.php
    """

    @property
    def cells(self):
        def is_table_cell(x: ObjectifiedElement) -> TypeGuard["tc"]:
            return isinstance(x, tc)

        return list(filter(is_table_cell, self.getchildren()))

    @property
    def properties(self):
        if hasattr(self, "trPr"):
            assert isinstance(self.trPr, trPr)
            return self.trPr

    @property
    def table_properties(self):
        if hasattr(self, "tblPrEx") and isinstance(self.tblPrEx, tblPrEx):
            return self.tblPrEx

    @override
    def to_tiptap(self, context: "DocumentContext"):
        table_row = TableRow()
        table_attrs = TableAttrs()
        if self.properties is not None:
            table_row.attrs = self.properties.to_tiptap(context)
        if self.table_properties is not None:
            table_attrs = self.table_properties.to_tiptap(context)
        cell_idx = 0
        for cell in self.cells:
            if cell.properties.vertical_merge == "continue":
                continue
            node = cell.to_tiptap(context)
            if context.table_grid:
                node.attrs.colwidth = context.table_grid[cell_idx : cell_idx + node.attrs.colspan]
                cell_idx += node.attrs.colspan
            node.attrs.merge_with(TableCellAttrs.from_(table_attrs), ignore_existing_value=False)
            table_row.content.append(node)
        return table_row


@no_auto_trace
@word_element
class trPr(WordNSElement):
    @property
    def height(self):
        if hasattr(self, "trHeight"):
            val = self.trHeight.attrib.get(f"{{{w}}}val")
            if val:
                return twips_to_pixels(float(val))

    @override
    def to_tiptap(self, context: "DocumentContext"):
        return TableRow.Attrs(height=self.height)


@no_auto_trace
@word_element
class tc(WordNSElement):
    """
    Table Cell
    http://officeopenxml.com/WPtableCell.php
    """

    @property
    def properties(self):
        assert isinstance(self.tcPr, tcPr)
        return self.tcPr

    @property
    def paragraphs(self) -> list[p]:
        return self.xpath("w:p", namespaces=namespaces)  # pyright: ignore[reportAny]

    @override
    def to_tiptap(self, context: "DocumentContext"):
        attrs = self.properties.to_tiptap(context)
        table_cell = TableCell(attrs=attrs)
        context.no_defaults = True
        if not hasattr(self, "paragraphs"):
            return table_cell
        for paragraph in self.paragraphs:
            node = paragraph.to_tiptap(context)
            if isinstance(node, ListItem):
                assert paragraph.properties is not None
                if paragraph.properties.list is not None:
                    num_id = paragraph.properties.list.num_id
                    level = paragraph.properties.list.level
                elif list_attr := context.get_style(paragraph.properties.style).get("list"):
                    num_id = list_attr["num_id"]
                    level = list_attr["lvl"]
                context.handle_list_item(num_id, level, node, table_cell)
            else:
                context.clear_list_node_cache(None)
                context.clear_list_level_cache(None)
                table_cell.content.append(node)
        # clear level cache because once table cell is ended we shouldn't add levels to the lists inside that cell
        context.clear_list_node_cache(None)
        context.clear_list_level_cache(None)
        context.no_defaults = False
        return table_cell


@no_auto_trace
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
    def vertical_merge(self) -> Literal["continue", "restart"] | None:
        """This is used to for merge cells across rows"""
        if hasattr(self, "vMerge"):
            return self.vMerge.attrib.get(f"{{{w}}}val", "continue")  # pyright: ignore[reportReturnType]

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
    def color(self):
        if not hasattr(self, "shd"):
            return
        value = self.shd.attrib.get(f"{{{w}}}color", "auto")
        if value == "auto":
            return None
        return "#" + value
        # <w:shd w:val="clear" w:color="auto" w:fill="D9D9D9" w:themeFill="background1" w:themeFillShade="D9"/>

    @property
    def background(self):
        if not hasattr(self, "shd"):
            return
        value = self.shd.attrib.get(f"{{{w}}}fill", "auto")
        if value == "auto":
            return None
        return "#" + value

    @property
    def vertical_align(self) -> Literal["top", "middle", "bottom"] | None:
        """It can be top, center or bottom"""
        if hasattr(self, "vAlign"):
            val = self.vAlign.attrib.get(f"{{{w}}}val")
            if val == "center":
                val = "middle"
            return val  # pyright: ignore[reportReturnType]

    @property
    def borders(self):
        if hasattr(self, "tcBorders"):
            assert isinstance(self.tcBorders, tcBorders)
            return self.tcBorders

    @property
    def margin(self):
        if hasattr(self, "tcMar"):
            assert isinstance(self.tcMar, tcMar)
            return self.tcMar

    @override
    def to_tiptap(self, context: "DocumentContext"):
        cell_attrs = TableCellAttrs(
            colspan=self.colspan, background=self.background, color=self.color, verticalAlign=self.vertical_align
        )
        if self.borders is not None:
            borders = self.borders.to_tiptap(context)
            if borders.borderTop:
                cell_attrs.borderTop = borders.borderTop
            if borders.borderBottom:
                cell_attrs.borderBottom = borders.borderBottom
            if borders.borderLeft:
                cell_attrs.borderLeft = borders.borderLeft
            if borders.borderRight:
                cell_attrs.borderRight = borders.borderRight

        if self.margin is not None:
            if self.margin.top_:
                cell_attrs.marginTop = self.margin.top_
            if self.margin.bottom_:
                cell_attrs.marginBottom = self.margin.bottom_
            if self.margin.left_:
                cell_attrs.marginLeft = self.margin.left_
            if self.margin.right_:
                cell_attrs.marginRight = self.margin.right_
        return cell_attrs


@no_auto_trace
@word_element
class tcBorders(tblBorders):
    pass


@no_auto_trace
@word_element
class tcMar(WordNSElement):
    def parse(self, ele: ObjectifiedElement | None):
        if ele is None:
            return None
        val = ele.attrib.get(f"{{{w}}}w")
        if not val:
            return None
        type_ = ele.attrib.get(f"{{{w}}}type")
        if type_ == "nil":
            return None
        return twips_to_pt(float(val))

    @property
    def top_(self):
        if hasattr(self, "top"):
            return self.parse(self.top)

    @property
    def bottom_(self):
        if hasattr(self, "bottom"):
            return self.parse(self.bottom)

    @property
    def left_(self):
        val = None
        if hasattr(self, "left"):
            val = self.parse(self.left)
        if val is None and hasattr(self, "start"):
            val = self.parse(self.start)
        return val

    @property
    def right_(self):
        val = None
        if hasattr(self, "right"):
            val = self.parse(self.right)
        if val is None and hasattr(self, "end"):
            val = self.parse(self.end)
        return val


@no_auto_trace
@word_element
class sdt(WordNSElement):
    """https://learn.microsoft.com/en-us/office/dev/add-ins/word/create-better-add-ins-for-word-with-office-open-xml#work-with-content-controls"""

    @override
    def to_tiptap(self, context: "DocumentContext"):
        tiptap: list[Block] = []
        return tiptap


@no_auto_trace
@word_element
class numPr(WordNSElement):
    """
    Numbering Properties
    """

    @property
    def level(self):
        if hasattr(self, "ilvl"):
            lvl = self.ilvl.attrib.get(f"{{{w}}}val", "0")
            return int(lvl)

    @property
    def num_id(self):
        if hasattr(self, "numId"):
            num_id = self.numId.attrib.get(f"{{{w}}}val")
            if num_id is not None:
                return int(num_id)


@no_auto_trace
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

    @property
    def style(self) -> str | None:
        style = self.xpath("../w:pPr/w:pStyle/@w:val", namespaces=namespaces)
        if style:
            return style[0]
        return "Normal"

    @override
    def to_tiptap(self, context: "DocumentContext"):
        marks: set[Marks] = set()

        text_style = TextStyle()

        default_styles = context.styles.get_by_id(self.style)
        if default_styles is not None and default_styles.run is not None:
            marks = marks.union(default_styles.run.tiptap_marks)
            text_style.attrs.merge_with(default_styles.run.to_tiptap(context).attrs)

        if self.properties is not None:
            marks = marks.union(self.properties.tiptap_marks.copy())
            text_style.attrs.merge_with(self.properties.to_tiptap(context).attrs)

        marks.add(text_style)

        children = list(filter(lambda x: not isinstance(x, rPr), self.getchildren()))
        content: list[Inline] = []
        if children:
            for child in children:
                if isinstance(child, t):
                    content.append(Text(text=child.text or "", marks=list(marks)))
                if isinstance(child, br):
                    content.append(HardBreak())
                if isinstance(child, tab):
                    content.append(Tab())
                if isinstance(child, drawing):
                    if image := child.to_tiptap(context):
                        content.append(image)
        return content


@no_auto_trace
@word_element
class hyperlink(WordNSElement):
    """
    Link
    http://officeopenxml.com/WPtext.php
    """

    @override
    def to_tiptap(self, context: "DocumentContext") -> list[Inline]:
        href = context.get_target(self.attrib.get(f"{{{rel}}}id", "")) or ""
        link_mark = Link(attrs=Link.Attrs(href=href))
        content: list[Inline] = []
        for run in self.getchildren():
            if not isinstance(run, r):
                continue
            content.extend(run.to_tiptap(context))
        for node in content:
            if node.type == "text":
                node.marks.append(link_mark)
        return content


@no_auto_trace
@word_element
class rPr(WordNSElement):
    """
    Run Properties
    http://officeopenxml.com/WPtextFormatting.php
    """

    @property
    def family(self):
        if hasattr(self, "rFonts"):
            family = self.rFonts.attrib.get(f"{{{w}}}ascii")
            if family:
                return family
            family = self.rFonts.attrib.get(f"{{{w}}}cs")
            if family:
                return family
            family = self.rFonts.attrib.get(f"{{{w}}}asciiTheme")
            return family

    @property
    def highlight_(self):
        if hasattr(self, "highlight"):
            value = self.highlight.attrib.get(f"{{{w}}}val")
            return value

    @property
    def size(self):
        if hasattr(self, "sz"):
            if size := self.sz.attrib.get(f"{{{w}}}val"):
                return float(size) // 2

    @property
    def color_(self):
        if hasattr(self, "color"):
            if color := self.color.attrib.get(f"{{{w}}}val"):
                if color == "auto":
                    return "auto"
                return "#" + color

    @property
    def underline(self):
        if hasattr(self, "u"):
            value = self.u.attrib.get(f"{{{w}}}val", "1")
            if value in {"none", "0"}:
                return None
            return value or "1"

    @property
    def bold(self):
        if hasattr(self, "b"):
            value = self.b.attrib.get(f"{{{w}}}val", "1")
            return value not in {"none", "0"}
        return False

    @property
    def italic(self):
        if hasattr(self, "i"):
            value = self.i.attrib.get(f"{{{w}}}val", "1")
            return value not in {"none", "0"}
        return False

    @property
    def strikethrough(self):
        if hasattr(self, "strike"):
            value = self.strike.attrib.get(f"{{{w}}}val", "1")
            return value not in {"none", "0"}
        return False

    @property
    def subscript(self):
        if hasattr(self, "vertAlign"):
            vert_align = self.vertAlign.attrib.get(f"{{{w}}}val")
            return vert_align == "subscript"
        return False

    @property
    def superscript(self):
        if hasattr(self, "vertAlign"):
            vert_align = self.vertAlign.attrib.get(f"{{{w}}}val")
            return vert_align == "superscript"
        return False

    @override
    def to_tiptap(self, context: "DocumentContext") -> TextStyle:
        fontFamily = self.family
        if context.theme is not None and fontFamily:
            script = None
            lang_code = None
            if hasattr(self, "lang"):
                lang_code = self.lang.attrib.get(f"{{{w}}}bidi", "")
                if lang_code:
                    if language := Language.get(lang_code).language:
                        script = data_dicts.DEFAULT_SCRIPTS.get(language)
            fontFamily = context.theme.font.get_theme_font(fontFamily, script)

        text_style = TextStyle(
            attrs=TextStyle.Attrs(
                fontFamily=fontFamily,
                fontSize=self.size,
                color=self.color_,
            )
        )

        return text_style

    @property
    def tiptap_marks(self):
        marks: list[Marks] = []
        if self.italic:
            marks.append(Italic())
        if self.bold:
            marks.append(Bold())
        if self.strikethrough:
            marks.append(Strike())
        if self.underline:
            marks.append(Underline())
        if self.highlight_:
            marks.append(Highlight(attrs=Highlight.Attrs(color=self.highlight_)))
        if self.superscript:
            marks.append(Superscript())
        if self.subscript:
            marks.append(Subscript())
        return marks


@no_auto_trace
@word_element
class br(WordNSElement):
    pass


@no_auto_trace
@word_element
class t(WordNSElement):
    pass


@no_auto_trace
@word_element
class tab(WordNSElement):
    pass


@no_auto_trace
@word_element
class drawing(WordNSElement):
    """
    http://www.officeopenxml.com/drwPicInWord.php
    """

    @property
    def image(self):
        ele = self.xpath(".//pic:pic", namespaces=namespaces)
        if ele:
            p = ele[0]
            assert isinstance(p, pic)
            return p

    @property
    def margin_top(self):
        distance_top = int(self.getchildren()[0].attrib.get("distT", 0))
        return emu_to_centimeters(distance_top)

    @property
    def margin_bottom(self):
        distance_bottom = int(self.getchildren()[0].attrib.get("distB", 0))
        return emu_to_centimeters(distance_bottom)

    @property
    def margin_left(self):
        distance_left = int(self.getchildren()[0].attrib.get("distL", 0))
        return emu_to_centimeters(distance_left)

    @property
    def margin_right(self):
        distance_right = int(self.getchildren()[0].attrib.get("distR", 0))
        return emu_to_centimeters(distance_right)

    @property
    def height(self):
        vals = self.xpath(".//wp:extent/@cy", namespaces=namespaces)
        return emu_to_pixels(float(vals[0])) if vals else None

    @property
    def width(self):
        vals = self.xpath(".//wp:extent/@cx", namespaces=namespaces)
        return emu_to_pixels(float(vals[0])) if vals else None

    @property
    def top(self):
        vals = self.xpath(".//wp:positionV/wp:posOffset/text()", namespaces=namespaces)
        return emu_to_pixels(float(vals[0])) if vals else None

    @property
    def left(self):
        vals = self.xpath(".//wp:positionH/wp:posOffset/text()", namespaces=namespaces)
        return emu_to_pixels(float(vals[0])) if vals else None

    @property
    def is_inline(self):
        return bool(self.xpath("./wp:inline", namespaces=namespaces))

    @property
    def offset_top(self):
        val = self.xpath(".//a:srcRect/@t", namespaces=namespaces)
        return int(val[0]) / 1000 if val else None

    @property
    def offset_left(self):
        val = self.xpath(".//a:srcRect/@l", namespaces=namespaces)
        return int(val[0]) / 1000 if val else None

    @override
    def to_tiptap(self, context: "DocumentContext") -> Image | None:
        image = None
        if self.image is not None:
            image = self.image.to_tiptap(context)
        if image:
            if self.is_inline:
                image.attrs.wrapStyle = "inline"
            image.attrs.marginTop = self.margin_top
            image.attrs.marginBottom = self.margin_bottom
            image.attrs.marginLeft = self.margin_left
            image.attrs.marginRight = self.margin_right
            image.attrs.height = self.height
            image.attrs.width = self.width
            image.attrs.top = self.top
            image.attrs.left = self.left
            image.attrs.offsetTop = self.offset_top
            image.attrs.offsetLeft = self.offset_left
        return image


@picture_element
class pic(PictureNSElement):
    """
    http://www.officeopenxml.com/drwPic.php
    """

    @property
    def image_id(self) -> str | None:
        vals = self.xpath(".//a:blip/@r:embed", namespaces=namespaces)
        return vals[0] if vals else None

    @override
    def to_tiptap(self, context: "DocumentContext") -> Image | None:
        if self.image_id:
            key = context.get_target(self.image_id) or ""
            return Image(attrs=Image.Attrs(key=key))
