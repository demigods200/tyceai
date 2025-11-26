import json
import subprocess
from difflib import context_diff, ndiff

import pytest
from lxml.etree import fromstring, tostring

from app.models.tiptap.node import Document


def run_tiptap(data: str) -> str:
    result = subprocess.run(
        ["npx", "tsx", "scripts/generate-html.ts", data],
        check=True,
        stdout=subprocess.PIPE,
        cwd="../frontend/",
    )
    return result.stdout.decode()


def run_backend(data: str) -> str:
    doc = Document.model_validate_json(data)
    return tostring(doc.content[0].get_html(with_id=False)).decode()


def normalize(html: str):
    parsed_html = fromstring(html)
    pretty_html = tostring(parsed_html).decode()
    return pretty_html


# Define multiple test cases as a list of tuples
test_cases = [
    (
        {
            "type": "doc",
            "content": [
                {
                    "type": "page",
                    "content": [
                        {
                            "type": "paragraph",
                            "content": [{"type": "text", "text": "Hello"}],
                        }
                    ],
                }
            ],
        },
        "Simple paragraph with text",
    ),
    (
        {
            "type": "doc",
            "content": [
                {
                    "type": "page",
                    "content": [
                        {
                            "type": "paragraph",
                            "content": [
                                {
                                    "type": "text",
                                    "marks": [{"type": "bold"}],
                                    "text": "Bold",
                                }
                            ],
                        }
                    ],
                }
            ],
        },
        "Paragraph with bold text",
    ),
]


@pytest.mark.parametrize("input_json, description", test_cases)
def test_parity(input_json, description):
    html_a = normalize(run_tiptap(json.dumps(input_json)))
    html_b = normalize(run_backend(json.dumps(input_json)))
    assert html_a == html_b, f"Mismatch for test case: {description}"
