import json
import subprocess
from io import BytesIO
from pathlib import Path

import pytest
from lxml.etree import tostring

from app.models.tiptap.node import Document
from app.services.document_parser.parser import DocumentParser, DocumentParserConfig

docx_files = Path("tests/fixtures/docx").iterdir()
content = Path("./content.json")


def run_tiptap(data: str):
    content.write_text(data)
    result = subprocess.run(
        ["npx", "tsx", "scripts/html-to-tiptap-json.ts", str(content.absolute())],
        check=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        cwd="../frontend/",
    )
    return json.loads(result.stdout)


def run_backend(data: str):
    doc = Document.model_validate_json(data)
    return tostring(doc.content[0].get_html(with_id=True)).decode()


# Define multiple test cases as a list of tuples
test_cases = [file for file in docx_files]


@pytest.mark.parametrize("file", test_cases)
def test_parity(file: Path):
    try:
        parser = DocumentParser(BytesIO(file.read_bytes()), config=DocumentParserConfig(upload_images=False))
        doc = parser.parse()
        doc_json = json.dumps(doc.model_dump(), indent=2, sort_keys=True)
        pydantic_html = run_backend(doc_json)
        tiptap_json = run_tiptap(pydantic_html)
        assert doc.model_dump() == tiptap_json, f"Mismatch for test case: {file.name}"
    finally:
        content.unlink(missing_ok=True)
