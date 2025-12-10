from logfire import no_auto_trace

from app.services.document_parser.document import numPr, pPr, rPr, tblPr
from app.services.document_parser.registry import WordNSElement, namespaces, w, word_element


@word_element
@no_auto_trace
class styles(WordNSElement):
    @property
    def paragraph_defaults(self):
        if (
            not hasattr(self, "docDefaults")
            or not hasattr(self.docDefaults, "pPrDefault")
            or not hasattr(self.docDefaults.pPrDefault, "pPr")
        ):
            return None
        assert isinstance(self.docDefaults.pPrDefault.pPr, pPr)
        return self.docDefaults.pPrDefault.pPr

    @property
    def run_defaults(self):
        if (
            not hasattr(self, "docDefaults")
            or not hasattr(self.docDefaults, "rPrDefault")
            or not hasattr(self.docDefaults.rPrDefault, "rPr")
        ):
            return None
        assert isinstance(self.docDefaults.rPrDefault.rPr, rPr)
        return self.docDefaults.rPrDefault.rPr

    @property
    def predefined(self) -> list["style"]:
        predefined_styles = filter(lambda x: isinstance(x, style), self.getchildren())
        return predefined_styles

    def get_by_id(self, style_id: str | None):
        if style_id is None:
            return None
        if match := self.xpath(f"w:style[@w:styleId='{style_id}']", namespaces=namespaces):
            found_style = match[0]
            assert isinstance(found_style, style)
            return found_style


@word_element
@no_auto_trace
class style(WordNSElement):
    """http://officeopenxml.com/WPstyles.php"""

    @property
    def name(self) -> str:
        return self.name.attrib.get(f"{{{w}}}val")

    @property
    def style_id(self):
        return self.attrib.get(f"{{{w}}}styleId", "")

    @property
    def based_on(self):
        if not hasattr(self, "basedOn"):
            return None
        return self.basedOn.attrib.get(f"{{{w}}}val")

    @property
    def type(self):
        """Possible values: character, numbering, paragraph, table"""
        return self.attrib.get(f"{{{w}}}type")

    @property
    def paragraph(self):
        if hasattr(self, "pPr"):
            assert isinstance(self.pPr, pPr)
            return self.pPr

    @property
    def run(self):
        if hasattr(self, "rPr"):
            assert isinstance(self.rPr, rPr)
            return self.rPr

    @property
    def list(self):
        if hasattr(self, "numPr"):
            assert isinstance(self.numPr, numPr)
            return self.numPr

    @property
    def table(self):
        if hasattr(self, "tblPr"):
            assert isinstance(self.tblPr, tblPr)
            return self.tblPr
