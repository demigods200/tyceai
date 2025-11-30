import base64
import zipfile
from dataclasses import dataclass
from logging import getLogger
from typing import IO
from uuid import uuid4

from logfire import no_auto_trace
from lxml import etree, objectify

from app.services.document_parser.context import DocumentContext
from app.services.document_parser.document import document
from app.services.document_parser.numbering import numbering
from app.services.document_parser.registry import lookup
from app.services.document_parser.styles import styles
from app.services.document_parser.theme import theme
from app.utils.files import ext_to_mime
from app.utils.s3 import bucket

logger = getLogger(__name__)


@dataclass
class DocumentParserConfig:
    upload_images: bool = True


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
    config: DocumentParserConfig

    def __init__(self, document: str | IO[bytes], config: DocumentParserConfig | None = None) -> None:
        if not config:
            config = DocumentParserConfig()
        self.config = config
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
                self.rels = self.parse_rels(z)
        self.styles = self.parse_style()
        if self._numbering_xml:
            self.numbering = self.parse_numbering()
        if self._theme_xml:
            self.theme = self.parse_theme()

    def parse(self):
        parser = etree.XMLParser(remove_blank_text=True)
        parser.set_element_class_lookup(lookup)
        document_element: "document" = objectify.fromstring(self._document_xml, parser)
        context = DocumentContext(self.styles, self.numbering, self.theme, self.rels)
        context.compile_styles()
        return document_element.to_tiptap(context)

    def parse_rels(self, z: zipfile.ZipFile):
        rels: dict[str, str] = {}
        parser = etree.XMLParser(remove_blank_text=True)
        rels_element = objectify.fromstring(self._rels_xml, parser)
        for element in rels_element.getchildren():
            rel_id = element.attrib.get("Id", "")
            target = element.attrib.get("Target", "")
            target_mode = element.attrib.get("TargetMode", "")
            [_, ext] = target.rsplit(".", maxsplit=1)
            mime = ext_to_mime.get(ext, "")
            if target_mode != "External" and mime.startswith("image"):
                image_data = z.open("word/" + target).read()
                target = f"doc-images/{uuid4()}.{ext}"
                if self.config.upload_images:
                    bucket.put_object(Key=target, Body=image_data)
                # target = f"data:{mime};base64," + base64.encodebytes(image_data).decode()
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
