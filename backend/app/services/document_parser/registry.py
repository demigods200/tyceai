from typing import TYPE_CHECKING, override

from lxml import etree, objectify

from app.models.tiptap.node import Block, Inline
from app.utils.pydantic import CustomModel

if TYPE_CHECKING:
    from app.services.document_parser.context import DocumentContext

w = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
r = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
a = "http://schemas.openxmlformats.org/drawingml/2006/main"
wp = "http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"
pic = "http://schemas.openxmlformats.org/drawingml/2006/picture"
namespaces = {"w": w, "a": a, "r": r, "wp": wp, "pic": pic}


lookup = etree.ElementNamespaceClassLookup(objectify.ObjectifyElementClassLookup())
word_element = lookup.get_namespace(w)
theme_element = lookup.get_namespace(a)
word_processing_element = lookup.get_namespace(wp)
picture_element = lookup.get_namespace(pic)


class NSElement(objectify.ObjectifiedElement):
    @override
    def __str__(self):
        items: list[str] = []
        for attrib, val in self.items():
            items.append(attrib.replace(f"{{{w}}}", "") + "=" + val)
        return f"{self.__class__.__name__}({', '.join(items)})"

    def to_tiptap(self, _context: "DocumentContext") -> CustomModel | list[Block] | list[Inline] | None:
        raise NotImplementedError(f"{self.tag} doesn't implement to_tiptap")


@word_element(None)
class WordNSElement(NSElement):
    pass


@theme_element(None)
class ThemeNSElement(NSElement):
    pass


@word_processing_element(None)
class WordProccesingNSElement(NSElement):
    pass


@picture_element(None)
class PictureNSElement(NSElement):
    pass
