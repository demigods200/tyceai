from logging import getLogger
from typing import Literal

from lxml import html
from nanoid import generate
from pydantic_ai import ModelRetry, RunContext
from pydantic_ai.messages import ToolReturn

from app.agent.context import Dependencies


def generate_content_tool(
    ctx: RunContext[Dependencies],
    operation_type: Literal["insert", "delete", "replace"],
    node_id: str,
    content: str,
):
    """
    Tool to generate only content in HTML.

    Args:
        operation_type (str): Type of operation to perform on the document
        node_id (str): Node ID from given document
        content (str): New HTML Content. (Supported tags: p, h1, h2, h3, h4, h5, h6, table, ol, ul)
    """

    doc = ctx.deps.document
    if not doc:
        raise ModelRetry("Missing document. Read document before calling generate_content_tool")

    old_element = doc.get_element_by_id(node_id)
    new_element = html.fromstring(content)

    for element in new_element.iter(["p", "h1", "h2", "h3", "h4", "h5", "h6"]):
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

    return ToolReturn(return_value=None, content=html.tostring(doc).decode())
