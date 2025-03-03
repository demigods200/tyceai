from pathlib import Path
import pytest
from fastapi.testclient import TestClient

from main import app

client = TestClient(app)

@pytest.mark.parametrize("filename", [
    "simple_Word_document.docx",
    "simple_Docs_document.docx"
])
def test_document_import(filename):
    """Test document import with different DOCX files."""
    test_file_path = Path(__file__).parent / "fixtures" / filename

    assert test_file_path.exists(), f"Test file not found: {test_file_path}"

    with open(test_file_path, "rb") as f:
        files = {"file": (filename, f, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")}

        response = client.post("/document/import", files=files)

        assert response.status_code == 200, f"Failed to import {filename}"

        data = response.json()
        assert "document" in data
        assert "type" in data["document"]
        assert data["document"]["type"] == "doc"

        print(f"Successfully imported {filename}")
