from logfire import no_auto_trace

from app.services.document_parser.document import pPr
from app.services.document_parser.registry import WordNSElement, namespaces, w, word_element


@word_element
@no_auto_trace
class numbering(WordNSElement):
    """http://officeopenxml.com/WPnumbering.php"""

    def get_by_id(self, id: int):
        abstract_num_id = self.xpath(f"w:num[@w:numId='{id}']/w:abstractNumId/@w:val", namespaces=namespaces)
        if abstract_num_id is not None and abstract_num_id:
            abstract_num = self.xpath(
                f"w:abstractNum[@w:abstractNumId='{abstract_num_id[0]}']",
                namespaces=namespaces,
            )[0]
            assert isinstance(abstract_num, abstractNum)
            return abstract_num


@word_element
class abstractNum(WordNSElement):
    """http://officeopenxml.com/WPnumberingAbstractNum.php"""

    def get_level(self, ilvl: int):
        level = self.xpath(f"w:lvl[@w:ilvl='{ilvl}']", namespaces=namespaces)[0]
        assert isinstance(level, lvl)
        return level


@word_element
class lvl(WordNSElement):
    # <w:pPr>
    #     <w:ind w:left="720" w:hanging="360" />
    # </w:pPr>
    # <w:rPr>
    #     <w:u w:val="none" />
    # </w:rPr>
    format_map: dict[str, str] = {
        "bullet": "disc",
        "cardinalText": "disc",
        "chicago": "disc",
        "decimal": "decimal",
        "decimalEnclosedCircle": "disc",
        "decimalEnclosedFullstop": "disc",
        "decimalEnclosedParen": "disc",
        "decimalZero": "decimal-leading-zero",
        "lowerLetter": "lower-alpha",
        "lowerRoman": "lower-roman",
        "none": "none",
        "ordinalText": "disc",
        "upperLetter": "upper-alpha",
        "upperRoman": "upper-roman",
    }

    format_text_map: dict[str, str] = {
        "o": "circle",
        "": "square",
    }

    @property
    def start(self):
        val: list[str] = self.xpath("w:start/@w:val", namespaces=namespaces)
        if val:
            return int(val[0])
        return 1

    @property
    def format(self):
        fmt = self.numFmt.attrib.get(f"{{{w}}}val", "")
        format = self.format_map.get(fmt, "disc")
        if format == "disc" and self.format_text:
            return self.format_text_map.get(self.format_text, "disc")
        return format

    @property
    def type(self):
        if self.format == "disc" or self.format in self.format_text_map.values():
            return "bullet"
        return "ordered"

    @property
    def format_text(self):
        return self.lvlText.attrib.get(f"{{{w}}}val")

    @property
    def format_justify(self):
        return self.lvlJc.attrib.get(f"{{{w}}}val")

    @property
    def properties(self):
        assert isinstance(self.pPr, pPr)
        return self.pPr
