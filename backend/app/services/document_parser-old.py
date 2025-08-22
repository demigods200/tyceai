import base64
import logging
from collections import defaultdict
from collections.abc import Generator
from contextlib import contextmanager
from io import BytesIO
from typing import IO, Any, Literal, TypedDict, no_type_check

from docx import Document
from docx.document import Document as DocumentObject
from docx.oxml.numbering import CT_Num
from docx.table import Table
from docx.text.paragraph import Paragraph
from docx.text.run import Run

from app.models.tiptap import node
from app.models.tiptap.marks import Bold, Italic, Link, Marks, Strike, Subscript, Superscript, TextStyle, Underline

logger = logging.getLogger()


class BulletStyle(TypedDict):
    start: int
    type: str
    format: Literal["bullet", "decimal", "lowerLetter", "lowerRoman", "upperLetter", "upperRoman"]
    lvlText: str
    justify: Literal["left"]
    indent: dict[Literal["left", "right", "hanging"], int]


bullet_type = {
    "decimal": "1",
    "lowerLetter": "a",
    "upperLetter": "A",
    "lowerRoman": "i",
    "upperRoman": "I",
    "●": "disc",
    "o": "circle",
}


class DocumentParser:
    _document: DocumentObject
    _numbering: dict[int, dict[int, BulletStyle]]
    _current_node: Any
    _numbering_context: dict[str, int]

    def __init__(self, document: str | IO[bytes]) -> None:
        self._document = Document(document)
        self._numbering = self.get_numbering_defs()
        self._current_node = node.Document()
        self._numbering_context = defaultdict(int)

    @contextmanager
    def create_node[T](self, node_type: T, *args, **kwds) -> Generator[T]:
        resource = node_type(*args, **kwds, _parent=self._current_node)
        self._current_node.content.append(resource)
        self._current_node = resource
        try:
            yield resource
        finally:
            self._current_node = self._current_node._parent

    def get_numbering_defs(self):
        def get_val(obj: Any, path: str) -> str:
            ns = {"w": obj.nsmap["w"]}
            result = obj.xpath(path, namespaces=ns)
            if not result:
                return "0"
            if isinstance(result, list):
                return result[0]
            return result

        try:
            num: dict[int, dict[int, BulletStyle]] = {}
            abstract_num: dict[int, dict[int, BulletStyle]] = {}
            numbering = self._document.part.numbering_part.numbering_definitions._numbering
            # TODO: look into binding this xml to actual class using register_element_cls
            for numbering_type in numbering.iterchildren():
                if isinstance(numbering_type, CT_Num):
                    num[numbering_type.numId] = abstract_num.pop(numbering_type.abstractNumId.val)
                    continue
                abstract_num_id = get_val(numbering_type, "@w:abstractNumId")
                levels = {}

                for level in numbering_type.findall("w:lvl", numbering_type.nsmap):
                    # Get basic level attributes
                    levels[int(get_val(level, "@w:ilvl"))] = {
                        "start": get_val(level, ".//w:start/@w:val"),
                        "type": get_val(level, ".//w:numFmt/@w:val"),
                        "format": get_val(level, ".//w:numFmt/@w:val"),
                        "lvlText": get_val(level, ".//w:lvlText/@w:val"),
                        "justify": get_val(level, ".//w:lvlJc/@w:val"),
                        "indent": {
                            "left": int(get_val(level, ".//w:ind/@w:left")) / 15,
                            "right": int(get_val(level, ".//w:ind/@w:right")) / 15,
                            "hanging": int(get_val(level, ".//w:ind/@w:hanging")) / 15,
                        },
                    }
                abstract_num[int(abstract_num_id)] = levels
            return num
        except Exception as e:
            print("Failed to parse numbering definitions:", e)
            raise e

    def extract_image(self, image_rel) -> node.Image | None:
        """Extract image from document and convert to base64"""
        try:
            # Get the image part directly from the relationship
            # The image_rel is already the relationship object, not just a reference
            image_part = image_rel.target_part

            # Get image data and content type
            image_bytes = BytesIO(image_part.blob)
            content_type = image_part.content_type

            # Convert to base64
            base64_data = base64.b64encode(image_bytes.getvalue()).decode("utf-8")
            src = f"data:{content_type};base64,{base64_data}"

            # Create image node
            image_node = node.Image(
                attrs=node.Image.Attrs(src=src, alt=image_rel.target_ref, title=image_rel.target_ref)
            )

            return image_node
        except Exception as e:
            print(f"Failed to extract image: {e}")
            logger.error(f"Failed to extract image: {e}")
            return None

    def parse_table(self, table: Table):
        while not isinstance(self._current_node, node.Page):
            self._current_node = self._current_node._parent
        with self.create_node(node.Table):
            for row in table.rows:
                with self.create_node(node.TableRow):
                    for cell in row.cells:
                        with self.create_node(node.TableCell):
                            for idx, paragraph in enumerate(cell.paragraphs):
                                if paragraph._p.pPr.numPr is not None:
                                    self.parse_list(paragraph)
                                else:
                                    if isinstance(
                                        self._current_node,
                                        (node.BulletList, node.OrderedList),
                                    ):
                                        self._current_node = self._current_node._parent
                                    self.parse_paragraph(paragraph)
                                if idx == len(cell.paragraphs) - 1 and isinstance(
                                    self._current_node,
                                    (node.BulletList, node.OrderedList),
                                ):
                                    self._current_node = self._current_node._parent

    def create_list_node(self, numbering: BulletStyle, level: int, num_id: int):
        b_type = ""
        if numbering["format"] == "bullet":
            b_type = bullet_type.get(numbering["lvlText"], "")
        else:
            b_type = bullet_type.get(numbering["format"], "")
        list_attrs = node.ListAttrs(
            level=level,
            # leftIndent=numbering["indent"]["left"],
            # rightIndent=numbering["indent"]["right"],
            # leftIndent=numbering["indent"]["hanging"],
            start=self._numbering_context[f"{num_id}_{level}"] + 1,
            type=b_type,
            num_id=num_id,
        )
        if numbering.get("type") == "bullet":
            bullet_list = node.BulletList(_parent=self._current_node, attrs=list_attrs)
            self._current_node.content.append(bullet_list)
            self._current_node = bullet_list
        else:
            ordered_list = node.OrderedList(_parent=self._current_node, attrs=list_attrs)
            self._current_node.content.append(ordered_list)
            self._current_node = ordered_list

    @no_type_check
    def parse_list(self, paragraph: Paragraph):
        # FIXME: nested list start number
        numId = paragraph._p.pPr.numPr.numId.val
        level = paragraph._p.pPr.numPr.ilvl.val
        current_numbering = self._numbering.get(numId).get(level)
        if not isinstance(self._current_node, (node.BulletList, node.OrderedList)):
            self.create_list_node(current_numbering, level, numId)
        if self._current_node.attrs.num_id != numId:
            self._current_node = self._current_node._parent
            self.create_list_node(current_numbering, level, numId)
        if self._current_node.attrs.level < level:
            # add nested lists to previous list item
            self._current_node = self._current_node.content[-1]
            self.create_list_node(current_numbering, level, numId)
        while self._current_node.attrs.level > level:
            self._numbering_context[f"{self._current_node.attrs.num_id}_{self._current_node.attrs.level}"] = 0
            self._current_node = self._current_node._parent
            self._current_node = self._current_node._parent
        with self.create_node(
            node.ListItem,
            attrs=TextStyle.Attrs(
                rightIndent=current_numbering["indent"]["right"],
                computedRightIndent=current_numbering["indent"]["right"],
                leftIndent=current_numbering["indent"]["hanging"],
                computedLeftIndent=current_numbering["indent"]["hanging"],
            ),
        ):
            self.parse_paragraph(paragraph)
            self._numbering_context[f"{numId}_{level}"] += 1

    # TODO: compute this before hand and create mapping style_id+style_type -> set[Marks]
    def get_style_marks(self, style_id: str, style_type: str) -> set[Marks]:
        base_style = self._document.styles.get_by_id(style_id, style_type)
        textstyle_node = TextStyle(attrs=TextStyle.Attrs())
        marks: set[Marks] = set()
        if base_style is None:
            marks.add(textstyle_node)
            return marks
        if base_style.name == "normal":
            marks.add(textstyle_node)
            return marks
        if base_style.element.xpath(".//w:rPr/w:b/@w:val"):
            marks.add(Bold())
        if base_style.element.xpath(".//w:rPr/w:u/@w:val"):
            marks.add(Underline())
        if base_style.element.xpath(".//w:rPr/w:i/@w:val"):
            marks.add(Italic())
        if base_style.element.xpath(".//w:rPr/w:strike/@w:val"):
            marks.add(Strike())
        if color := base_style.element.xpath(".//w:rPr/w:color/@w:val"):
            textstyle_node.attrs.color = f"#{color[0]}"
        if size := base_style.element.xpath(".//w:rPr/w:sz/@w:val"):
            textstyle_node.attrs.fontSize = float(size[0]) / 2
        marks.add(textstyle_node)
        return marks

    def process_run(self, run: Run, marks: set[Marks]) -> None:
        """Process a run, handling both images and text"""
        has_images = self.process_run_images(run)
        if not has_images or run.text:
            self.parse_run(run, marks)

    @no_type_check
    def parse_paragraph(
        self,
        paragraph: Paragraph,
    ):
        node_type = node.Paragraph
        paragraph_style = TextStyle.Attrs()
        marks = set()
        if paragraph.style:
            marks = self.get_style_marks(paragraph.style.style_id, paragraph.style.type)

        # tiptap doesn't support heading inside listItem
        if paragraph.style and paragraph.style.name.startswith("Heading") and self._current_node.type != "listItem":
            level = min(int(paragraph.style.name.split(" ")[1]), 6)
            node_type = node.Heading
            paragraph_style = node.Heading.Attrs(level=level)

        if paragraph.paragraph_format.left_indent:
            paragraph_style.leftIndent = paragraph.paragraph_format.left_indent.twips / 15
            p_node = self._current_node._parent
            paragraph_style.computedLeftIndent = paragraph.paragraph_format.left_indent.twips / 15
            while not isinstance(p_node, (node.Page, node.Document)):
                if hasattr(p_node, "attrs") and hasattr(p_node.attrs, "leftIndent"):
                    paragraph_style.leftIndent -= p_node.attrs.leftIndent
                p_node = p_node._parent
            if isinstance(self._current_node, node.ListItem):
                self._current_node.attrs.leftIndent = paragraph_style.leftIndent
                self._current_node.attrs.computedLeftIndent = paragraph_style.leftIndent
        if paragraph.paragraph_format.right_indent:
            paragraph_style.rightIndent = paragraph.paragraph_format.right_indent.twips / 15
        if paragraph.paragraph_format.alignment:
            paragraph_style.textAlign = paragraph.paragraph_format.alignment.name.lower()
        try:
            if paragraph.paragraph_format.first_line_indent:
                paragraph_style.leftIndent += paragraph.paragraph_format.first_line_indent.twips / 15
                p_node = self._current_node._parent
                paragraph_style.computedLeftIndent += paragraph.paragraph_format.first_line_indent.twips / 15
                while not isinstance(p_node, (node.Page, node.Document)):
                    if hasattr(p_node, "attrs") and hasattr(p_node.attrs, "leftIndent"):
                        paragraph_style.leftIndent -= p_node.attrs.leftIndent
                    p_node = p_node._parent
                if isinstance(self._current_node, node.ListItem):
                    self._current_node.attrs.firstLineIndent = paragraph_style.leftIndent
        except ValueError as e:
            # fix the failed parsing
            logger.warning(e.args[0])

        with self.create_node(node_type, attrs=paragraph_style):
            for inner in paragraph.iter_inner_content():
                if isinstance(inner, Run):
                    self.process_run(inner, marks)
                    continue
                link_mark = Link(attrs=Link.Attrs(href=inner.url))
                marks.add(link_mark)
                for run in inner.runs:
                    self.process_run(run, marks)

    def process_run_images(self, run: Run) -> bool:
        """Process images in a run and return True if images were found"""
        found_images = False

        # Look for drawings in the run's XML
        for element in run._element.findall(".//w:drawing", run._element.nsmap):
            blip = element.find(".//a:blip", {"a": "http://schemas.openxmlformats.org/drawingml/2006/main"})
            if blip is not None:
                # Get the relationship ID
                embed_id = blip.get("{http://schemas.openxmlformats.org/officeDocument/2006/relationships}embed")
                if embed_id:
                    # Get the relationship
                    try:
                        image_rel = run.part.rels[embed_id]
                        # Extract the image and create an Image node
                        image_node = self.extract_image(image_rel)
                        if image_node:
                            # Add the image node to the current node's content
                            self._current_node.content.append(image_node)
                            found_images = True
                    except KeyError:
                        logger.warning(f"Could not find relationship with ID {embed_id}")

        return found_images

    def parse_run(self, run: Run, default_marks: set[Marks]):
        if not run.text:
            return
        text_node = node.Text(text=run.text, marks=[], _parent=self._current_node)
        found_marks: list[TextStyle] = list(filter(lambda x: x.type == "textStyle", default_marks))
        textstyle_node = TextStyle(attrs=TextStyle.Attrs())
        if found_marks:
            logger.warning(found_marks)
            (textstyle_node,) = found_marks
        marks = default_marks.copy()
        if run.bold or run.style and run.style.font.bold:
            marks.add(Bold())
        if run.italic or run.style and run.style.font.italic:
            marks.add(Italic())
        if run.underline or run.style and run.style.font.underline:
            marks.add(Underline())
        if run.style and run.style.font.strike:
            marks.add(Strike())
        if run.style and run.style.font.subscript:
            marks.add(Subscript())
        if run.style and run.style.font.superscript:
            marks.add(Superscript())

        if run.font.size:
            textstyle_node.attrs.fontSize = run.font.size.pt
        if run.font.name:
            textstyle_node.attrs.fontFamily = run.font.name
        if run.style and run.style.font.color.rgb:
            textstyle_node.attrs.color = f"#{run.style.font.color.rgb}"

        marks.add(textstyle_node)
        text_node.marks = list(marks)
        self._current_node.content.append(text_node)

    def parse(self) -> node.Document:
        with self.create_node(node.Page):
            for content in self._document.iter_inner_content():
                if isinstance(content, Table):
                    self.parse_table(content)
                else:
                    if content._p.pPr and content._p.pPr.numPr is not None:
                        self.parse_list(content)
                    else:
                        while isinstance(self._current_node, (node.BulletList, node.OrderedList)):
                            self._current_node = self._current_node._parent
                        self.parse_paragraph(content)
        return self._current_node
