import json
import subprocess
from io import BytesIO
from pathlib import Path
from typing import Any

import pytest
from lxml.etree import tostring

from app.services.document_parser.parser import DocumentParser, DocumentParserConfig

docx_files = Path("tests/fixtures/docx").iterdir()
content = Path("./content.json")


def run_tiptap(data: str) -> dict[str, Any]:  # pyright: ignore[reportExplicitAny]
    content.write_text(data)
    result = subprocess.run(
        ["npx", "tsx", "scripts/html-to-tiptap-json.ts", str(content.absolute())],
        check=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        cwd="../frontend/",
    )
    return json.loads(result.stdout)  # pyright: ignore[reportAny]


@pytest.mark.parametrize("file", [file for file in docx_files])
def test_backend_html_to_tiptap_json_content(file: Path):
    try:
        parser = DocumentParser(BytesIO(file.read_bytes()), config=DocumentParserConfig(upload_images=False))
        doc = parser.parse()
        # Create html using pydantic model
        pydantic_html = tostring(doc.content[0].get_html()).decode()
        # Recreate tiptap json from html
        tiptap_json = run_tiptap(pydantic_html)
        # Compare Original JSON with Recreated JSON
        assert doc.model_dump() == tiptap_json, f"Mismatch for test case: {file.name}"
    finally:
        content.unlink(missing_ok=True)
