from typing import TYPE_CHECKING, override

from lxml import etree, objectify

from app.utils.pydantic import CustomModel

if TYPE_CHECKING:
    from app.services.document_parser.parser import DocumentContext

w = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"
r = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
a = "http://schemas.openxmlformats.org/drawingml/2006/main"
namespaces = {"w": w, "a": a, "r": r}


lookup = etree.ElementNamespaceClassLookup(objectify.ObjectifyElementClassLookup())
word_element = lookup.get_namespace(w)
theme_element = lookup.get_namespace(a)


class NSElement(objectify.ObjectifiedElement):
    @override
    def __str__(self):
        items: list[str] = []
        for attrib, val in self.items():
            items.append(attrib.replace(f"{{{w}}}", "") + "=" + val)
        return f"{self.__class__.__name__}({', '.join(items)})"

    def to_tiptap(self, _context: "DocumentContext") -> CustomModel | None:
        raise NotImplementedError(f"{self.tag} doesn't implement to_tiptap")


@word_element(None)
class WordNSElement(NSElement):
    pass


@theme_element(None)
class ThemeNSElement(NSElement):
    pass
