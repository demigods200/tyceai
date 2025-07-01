import zipfile
from dataclasses import dataclass, field
from typing import IO, Any, Literal

from lxml import etree, objectify

from models.tiptap.node import BulletList, ListAttrs, ListItem, OrderedList, Page
from services.document_parser.document import document
from services.document_parser.numbering import numbering
from services.document_parser.registry import lookup
from services.document_parser.styles import styles
from services.document_parser.theme import theme


@dataclass
class DocumentContext:
    styles: "styles"
    numbering: "numbering | None"
    theme: "theme | None"
    merge_styles: bool = True
    root: Page | None = None
    table_grid: list[int] | None = None
    _list_context: dict[int, dict[int, int]] = field(default_factory=dict)

    def get_num_lvl(self, num_id: int, level: int):
        assert self.numbering is not None, "numbering.xml doesn't exist"
        num = self.numbering.get_by_id(num_id)
        if num is None:
            return None
        num_level = num.get_level(level)
        return num_level

    def create_list(self, num_id: int, level: int, start: int = 1):
        num_level = self.get_num_lvl(num_id, level)
        assert num_level is not None, "Invalid num_id. num_id doesn't exist in numbering"
        attrs = ListAttrs(
            type=num_level.format,
            start=max(num_level.start, start),
        )
        if num_level.type == "bullet":
            return BulletList(attrs=attrs)
        return OrderedList(attrs=attrs)

    def get_list(self, num_id: int, level: int):
        num = self._list_context.get(num_id, {})
        start = num.get(level, 1)
        list_node = self.create_list(num_id, level, start)
        num[level] = start + 1
        self._list_context[num_id] = num
        next_lvl_id = level + 1
        if next_lvl_id in num:
            num[next_lvl_id] = 1
        return list_node

    def get_list_location(self, num_id: int, level: int) -> Literal["root"] | ListItem:
        num = self._list_context.get(num_id, {})
        lvl = num.get(level - 1)
        return "root"

    def handle_list_item(self, root: Any, num_id: int, level: int, item: ListItem):
        num_level = self.get_num_lvl(num_id, level)
        if num_level is None:
            root.content.extend(item.content)
            return
        list_node = self.get_list(num_id, level)
        num_styles = ListItem.Attrs()
        if hasattr(num_level, "properties"):
            num_styles.merge_with(num_level.properties.to_tiptap(self))
        num_styles.absoluteLeftIndent = num_styles.leftIndent
        num_styles.absoluteRightIndent = num_styles.rightIndent
        if num_styles.firstLineIndent:
            num_styles.absoluteFirstLineIndent = num_styles.leftIndent or 0 + num_styles.firstLineIndent
        num_styles.merge_with(item.attrs)
        item.attrs = num_styles
        list_node.content.append(item)
        if len(list_node.content) == 1:
            place_to_insert = self.get_list_location(num_id, level)
            if place_to_insert == "root":
                root.content.append(list_node)
            else:
                place_to_insert.content.append(list_node)


class DocumentParser:
    _document_xml: bytes
    _styles_xml: bytes
    _numbering_xml: bytes | None = None
    _theme_xml: bytes | None = None
    styles: "styles"
    numbering: "numbering | None" = None
    theme: "theme | None" = None

    def __init__(self, document: str | IO[bytes]) -> None:
        with zipfile.ZipFile(document) as z:
            document = z.open("word/document.xml")
            self._document_xml = document.read()
            styles = z.open("word/styles.xml")
            self._styles_xml = styles.read()
            if "word/numbering.xml" in z.namelist():
                numbering = z.open("word/numbering.xml")
                self._numbering_xml = numbering.read()
            if "word/theme/theme1.xml" in z.namelist():
                theme = z.open("word/theme/theme1.xml")
                self._theme_xml = theme.read()
        self.styles = self.parse_style()
        if self._numbering_xml:
            self.numbering = self.parse_numbering()
        if self._theme_xml:
            self.theme = self.parse_theme()

    def parse(self):
        parser = etree.XMLParser(remove_blank_text=True)
        parser.set_element_class_lookup(lookup)
        document_element: "document" = objectify.fromstring(self._document_xml, parser)
        context = DocumentContext(self.styles, self.numbering, self.theme)
        return document_element.to_tiptap(context)

    def parse_style(self):
        parser = etree.XMLParser(remove_blank_text=True)
        parser.set_element_class_lookup(lookup)
        styles_element: "styles" = objectify.fromstring(self._styles_xml, parser)
        return styles_element

    def parse_numbering(self):
        parser = etree.XMLParser(remove_blank_text=True)
        parser.set_element_class_lookup(lookup)
        numbering_element: "numbering" = objectify.fromstring(self._numbering_xml, parser)
        return numbering_element

    def parse_theme(self):
        parser = etree.XMLParser(remove_blank_text=True)
        parser.set_element_class_lookup(lookup)
        theme_element: "theme" = objectify.fromstring(self._theme_xml, parser)
        return theme_element
