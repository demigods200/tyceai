from logging import getLogger
from typing import Literal

from lxml import html
from nanoid import generate
from pydantic_ai import ModelRetry, RunContext
from pydantic_ai.messages import ToolReturn

from app.agent.context import Dependencies


def edit_document_tool(
    ctx: RunContext[Dependencies],
    operation_type: Literal["insert", "delete", "replace"],
    node_id: str,
    content: str,
):
    """
    Tool to write or edit document using HTML

    | Tag                    | children  | Attributes                 |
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

    Args:
        operation_type (str): Type of operation to perform on the document
        node_id (str): Node ID from given document
        content (str): New HTML Content.
    """

    doc = ctx.deps.document
    if doc is None:
        raise ModelRetry("Missing document. Read document before calling generate_content_tool")

    try:
        old_element = doc.get_element_by_id(node_id)
    except KeyError:
        raise ModelRetry("Invalid node_id. Use node_id from latest document")

    new_element = html.fromstring(content or "<p></p>")

    editable_tags = ["p", "h1", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li", "table"]
    for element in new_element.iter(editable_tags):
        element.set("id", generate(size=8))

    getLogger().warning(f"{html.tostring(old_element, pretty_print=True)=}")
    getLogger().warning(f"{html.tostring(new_element, pretty_print=True)=}")
    match operation_type:
        case "insert":
            old_element.addnext(new_element)
        case "replace":
            parent = old_element.getparent()
            if parent is not None:
                parent.replace(old_element, new_element)
        case "delete":
            old_element.drop_tree()

    return ToolReturn(return_value=html.tostring(new_element), content=html.tostring(doc).decode())
