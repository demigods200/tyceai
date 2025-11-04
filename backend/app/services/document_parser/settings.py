from app.services.document_parser.registry import WordNSElement, w, word_element


@word_element
class settings(WordNSElement):
    @property
    def tab_width(self):
        val = self.defaultTabStop.attrib.get(f"{{{w}}}val")
