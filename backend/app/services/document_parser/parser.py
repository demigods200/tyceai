import zipfile
from dataclasses import dataclass, field
from logging import getLogger
from typing import IO

from logfire import no_auto_trace
from lxml import etree, objectify

from app.models.tiptap.node import BulletList, ListItem, OrderedList, Page, TableCell
from app.services.document_parser.document import document
from app.services.document_parser.numbering import lvl, numbering
from app.services.document_parser.registry import lookup
from app.services.document_parser.styles import styles
from app.services.document_parser.theme import theme

logger = getLogger(__name__)


@dataclass
class DocumentContext:
    styles: "styles"
    numbering: "numbering | None"
    theme: "theme | None"
    merge_styles: bool = field(default=True, init=False)
    root: Page | None = field(default=None, init=False)
    table_grid: list[int] | None = field(default=None, init=False)
    no_defaults: bool = field(default=False, init=False)
    relationship: dict[str, str] = field(default_factory=dict)
    _list_start_context: dict[str, int] = field(default_factory=dict, init=False)
    _list_node_cache: dict[int, dict[int, BulletList | OrderedList]] = field(default_factory=dict, init=False)
    _list_level_cache: dict[int, list[BulletList | OrderedList]] = field(default_factory=dict, init=False)

    def _get_list(self, num_id: int, level: int):
        if self.numbering is None:
            raise Exception("numbering.xml not found in document")

        # we need to delete next levels cache so we can create new list again that starts with 1
        for next_lvl in range(level + 1, 10):
            self.clear_list_node_cache(next_lvl)
            self._list_start_context[f"{num_id}-{next_lvl}"] = 1

        level_dict = self._list_node_cache.get(level, {})
        list_node = level_dict.get(num_id)
        if list_node:
            level_start = self._list_start_context.get(f"{num_id}-{level}", 1)
            self._list_start_context[f"{num_id}-{level}"] = level_start + 1
            return list_node

        # starting another list on same level should clear the old level cache for that level
        # so that we don't append items in old list
        level_dict = {}

        abstract_num = self.numbering.get_by_id(num_id)
        if abstract_num is not None:
            lvl = abstract_num.get_level(level)
            level_start = self._list_start_context.get(f"{num_id}-{level}", 1)
            level_start = max(lvl.start, level_start)

            list_node = BulletList() if lvl.type == "bullet" else OrderedList()
            list_node.attrs.type = lvl.format
            list_node.attrs.start = level_start
            self._list_start_context[f"{num_id}-{level}"] = level_start + 1
        else:
            list_node = BulletList()
            list_node.attrs.type = "none"

        level_dict[num_id] = list_node
        self._list_node_cache[level] = level_dict

        if level in self._list_level_cache:
            self._list_level_cache[level].append(list_node)
        else:
            self._list_level_cache[level] = [list_node]

        return list_node

    def clear_list_node_cache(self, level: int | None):
        if level:
            if level in self._list_node_cache:
                del self._list_node_cache[level]
        else:
            self._list_node_cache = {}

    def clear_list_level_cache(self, level: int | None):
        if level:
            if level in self._list_level_cache:
                del self._list_level_cache[level]
        else:
            self._list_level_cache = {}

    def handle_list_item(self, num_id: int, level: int, item: ListItem, root: Page | TableCell):
        if self.numbering is None:
            raise Exception("numbering.xml not found in document")

        list_node = self._get_list(num_id, level)
        list_node.content.append(item)
        num_xml = self.numbering.get_by_id(num_id)

        # Apply list item styles
        level_xml = None
        if num_xml is not None:
            level_xml = num_xml.get_level(level)
            if level_xml is not None:
                num_styles = self._get_list_item_attrs(level_xml)
                num_styles.merge_with(item.attrs)
                item.attrs = num_styles

        if len(list_node.content) == 1:
            if parent := self._get_parent(level):
                parent.content[-1].content.append(list_node)
            else:
                logger.warning(list_node)
                root.content.append(list_node)
                logger.warning(root)

    def _get_parent(self, level: int):
        if level == 0:
            return None

        while level != -1:
            list_nodes = self._list_level_cache.get(level - 1)
            if list_nodes:
                return list_nodes[-1]
            level -= 1
        return None

    def _get_list_item_attrs(self, num_level: lvl):
        num_styles = ListItem.Attrs()
        if hasattr(num_level, "properties"):
            num_styles.merge_with(num_level.properties.to_tiptap(self))
        if num_styles.firstLineIndent:
            num_styles.absoluteFirstLineIndent = (num_styles.leftIndent or 0) + num_styles.firstLineIndent
        return num_styles

    def get_target(self, rId: str):
        return self.relationship.get(rId)


@no_auto_trace
class DocumentParser:
    _document_xml: bytes
    _styles_xml: bytes
    _numbering_xml: bytes | None = None
    _theme_xml: bytes | None = None
    _rels_xml: bytes | None = None
    rels: dict[str, str]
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
            if "word/_rels/document.xml.rels" in z.namelist():
                rels = z.open("word/_rels/document.xml.rels")
                self._rels_xml = rels.read()
        self.styles = self.parse_style()
        if self._numbering_xml:
            self.numbering = self.parse_numbering()
        if self._theme_xml:
            self.theme = self.parse_theme()
        if self._rels_xml:
            self.rels = self.parse_rels()

    def parse(self):
        parser = etree.XMLParser(remove_blank_text=True)
        parser.set_element_class_lookup(lookup)
        document_element: "document" = objectify.fromstring(self._document_xml, parser)
        context = DocumentContext(self.styles, self.numbering, self.theme, self.rels)
        return document_element.to_tiptap(context)

    def parse_rels(self):
        rels: dict[str, str] = {}
        parser = etree.XMLParser(remove_blank_text=True)
        rels_element = objectify.fromstring(self._rels_xml, parser)
        for element in rels_element.getchildren():
            rel_id = element.attrib.get("Id", "")
            target = element.attrib.get("Target", "")
            rels[rel_id] = target
        return rels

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
