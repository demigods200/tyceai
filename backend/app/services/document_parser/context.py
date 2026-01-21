from dataclasses import dataclass, field
from logging import getLogger
from typing import TYPE_CHECKING, TypedDict

from logfire import no_auto_trace
from lxml import etree

from app.models.tiptap.node import BlockStyleAttrs, BulletList, Document, ListItem, OrderedList, TableAttrs, TableCell
from app.services.document_parser.registry import namespaces

if TYPE_CHECKING:
    from app.services.document_parser.numbering import lvl, numbering
    from app.services.document_parser.styles import styles
    from app.services.document_parser.theme import theme

logger = getLogger(__name__)


class ListValue(TypedDict):
    num_id: int
    lvl: int


class StyleMapValue(TypedDict):
    block: BlockStyleAttrs
    table: TableAttrs
    list: ListValue | None


@dataclass
@no_auto_trace
class DocumentContext:
    styles: "styles"
    numbering: "numbering | None"
    theme: "theme | None"
    merge_styles: bool = field(default=True, init=False)
    root: Document | None = field(default=None, init=False)
    table_grid: list[int | float] | None = field(default=None, init=False)
    no_defaults: bool = field(default=False, init=False)
    relationship: dict[str, str] = field(default_factory=dict)
    _list_ref: dict[str, str] = field(default_factory=dict, init=False)
    _list_start_context: dict[str, int] = field(default_factory=dict, init=False)
    _list_node_cache: dict[int, dict[int, BulletList | OrderedList]] = field(default_factory=dict, init=False)
    _list_level_cache: dict[int, list[BulletList | OrderedList]] = field(default_factory=dict, init=False)
    style_map: dict[str | None, StyleMapValue] = field(default_factory=dict, init=False)

    def _get_list(self, num_id: int, level: int):
        if self.numbering is None:
            raise Exception("numbering.xml not found in document")

        # we need to delete next levels cache so we can create new list again that starts with 1
        for next_lvl in range(level + 1, 10):
            key = f"{num_id}-{next_lvl}"
            self.clear_list_node_cache(next_lvl)
            self.clear_list_level_cache(next_lvl)
            self._list_start_context[key] = 1
            if key in self._list_ref:
                del self._list_ref[key]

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
            level_ref = self._list_ref.get(f"{num_id}-{level}")
            level_start = max(lvl.start, level_start)

            list_node = BulletList() if lvl.type == "bullet" else OrderedList()
            list_node.attrs.type = lvl.format
            list_node.attrs.start = level_start
            if level_ref:
                list_node.attrs.ref = level_ref
            else:
                self._list_ref[f"{num_id}-{level}"] = list_node.attrs.ref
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

    def handle_list_item(self, num_id: int, level: int, item: ListItem, root: Document | TableCell):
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
                item.attrs.merge_with(num_styles, ignore_existing_value=False)

        if len(list_node.content) == 1:
            if parent := self._get_parent(level):
                parent.content[-1].content.append(list_node)
            else:
                root.content.append(list_node)

    def _get_parent(self, level: int):
        if level == 0:
            return None

        while level != -1:
            list_nodes = self._list_level_cache.get(level - 1)
            if list_nodes:
                return list_nodes[-1]
            level -= 1
        return None

    def _get_list_item_attrs(self, num_level: "lvl"):
        num_styles = ListItem.Attrs(leftIndent=0)
        if hasattr(num_level, "properties"):
            num_styles.merge_with(ListItem.Attrs.from_(num_level.properties.to_tiptap(self)))
        if num_styles.leftIndent:
            num_styles.absoluteLeftIndent = num_styles.leftIndent
        return num_styles

    def get_target(self, rId: str):
        return self.relationship.get(rId)

    def find_level(self, num_id: int, style_id: str):
        if self.numbering is None:
            return None
        abstract_num = self.numbering.get_by_id(num_id)
        if abstract_num is None:
            return None
        lvl: list[str] = abstract_num.xpath(f'.//w:lvl[w:pStyle[@w:val="{style_id}"]]/@w:ilvl', namespaces=namespaces)
        if lvl:
            return int(lvl[0])

    def compile_styles(self):
        default_attrs = BlockStyleAttrs(fontFamily="Times New Roman", fontSize=10)

        if self.styles.run_defaults is not None:
            default_attrs.merge_with(
                BlockStyleAttrs.from_(self.styles.run_defaults.to_tiptap(self).attrs),
            )
        if self.styles.paragraph_defaults is not None:
            default_attrs.merge_with(self.styles.paragraph_defaults.to_tiptap(self))

        self.style_map[None] = {"block": default_attrs, "table": TableAttrs(), "list": None}

        for style in self.styles.predefined:
            list_attr: ListValue | None = None
            attrs = BlockStyleAttrs()
            table_attrs = TableAttrs()
            if style.run is not None:
                attrs.merge_with(
                    BlockStyleAttrs.from_(style.run.to_tiptap(self).attrs),
                    ignore_existing_value=False,
                )
            if style.paragraph is not None:
                attrs.merge_with(style.paragraph.to_tiptap(self), ignore_existing_value=False)
                if style.paragraph.list is not None and style.paragraph.list.num_id:
                    lvl = self.find_level(style.paragraph.list.num_id, style.style_id)
                    if lvl is not None:
                        list_attr = {"lvl": lvl, "num_id": style.paragraph.list.num_id}

            if style.table is not None:
                table_attrs.merge_with(style.table.to_tiptap(self))

            parent = self.styles.get_by_id(style.based_on)
            while parent is not None:
                if parent.run is not None:
                    attrs.merge_with(
                        BlockStyleAttrs.from_(parent.run.to_tiptap(self).attrs),
                        ignore_existing_value=False,
                    )
                if parent.paragraph is not None:
                    attrs.merge_with(parent.paragraph.to_tiptap(self), ignore_existing_value=False)
                if parent.table is not None:
                    table_attrs.merge_with(parent.table.to_tiptap(self), ignore_existing_value=False)
                parent = self.styles.get_by_id(parent.based_on)

            attrs.merge_with(default_attrs, ignore_existing_value=False)
            self.style_map[style.style_id] = {"block": attrs, "table": table_attrs, "list": list_attr}

    def get_style(self, style_id: str | None = None):
        return self.style_map.get(style_id, StyleMapValue(block=BlockStyleAttrs(), table=TableAttrs(), list=None))
