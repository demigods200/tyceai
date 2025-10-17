from typing import Literal

from lxml import html
from nanoid import generate
from pydantic_ai import ModelRetry, RunContext
from pydantic_ai.messages import ToolReturn

from app.agent.context import Dependencies


def edit_document_tool_v2(
    ctx: RunContext[Dependencies],
    document_id: str | None,
    document_path: str | None,
    operation: Literal["insert_after", "delete", "replace"],
    node_id: str,
    content: str,
):
    """
    Tool to write or edit document using HTML.
    - This tool can only generate HTML content, but without css styles.
    - There is a separate tool for CSS styling, which you can call after this tool to style the contents of this tool.
    - When making multiple edits across the document, call this tool multiple times for each non-overlapping edit.

    Args:
        document_id (str | None): The ID of the document to edit, in UUID format.
        document_path (str | None): The path of the document to edit, in string format.
        operation (str): Type of operation to perform on the document.
        node_id (str): Node ID from given document.
        content (str): New HTML Content.
            - DO NOT add style attributes to nodes.
            - ONLY generate allowed attributes
            | Tag                    | children  | Allowed Attributes         |
            | ---------------------- | --------- | -------------------------- |
            | p                      | span      | N/A                        |
            | h1, h2, h3, h4, h5, h6 | span      | N/A                        |
            | li                     | p, ol, ul | N/A                        |
            | ol                     | li        | N/A                        |
            | ul                     | li        | N/A                        |
            | span                   | N/A       | N/A                        |
            | table                  | tr        | N/A                        |
            | tr                     | th, td    | N/A                        |
            | th                     | p, ol, ul | colspan, rowspan, colwidth |
            | td                     | p, ol, ul | colspan, rowspan, colwidth |
            | hr                     | N/A       | N/A                        |
    """

    doc = ctx.deps.document
    if doc is None:
        raise ModelRetry("Missing document. Read document before calling edit_document_tool")

    try:
        old_element = doc.get_element_by_id(node_id)
    except KeyError:
        raise ModelRetry("Invalid node_id. Use node_id from latest document")

    new_element = html.fromstring(content or "<p></p>")

    editable_tags = ["p", "h1", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li", "table"]
    for element in new_element.iter(editable_tags):
        element.set("id", generate(size=8))

    match operation:
        case "insert_after":
            old_element.addnext(new_element)
        case "replace":
            parent = old_element.getparent()
            if parent is not None:
                parent.replace(old_element, new_element)
        case "delete":
            old_element.drop_tree()

    return ToolReturn(
        return_value={
            "document_id": document_id,
            "document_path": document_path,
            "node_id": node_id,
            "operation": operation,
            "content": html.tostring(new_element),
        },
        content=html.tostring(doc).decode(),
    )
