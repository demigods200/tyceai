from lxml import html
from pydantic_ai import ModelRetry, RunContext
from pydantic_ai.messages import ToolReturn

from app.agent.context import Dependencies


def generate_style_tool(ctx: RunContext[Dependencies], node_id: str, css: str):
    """
    Tool to style content using CSS. (Supported tags: p, h1, h2, h3, h4, h5, h6, table, ol, ul)

    Args:
        node_id (str): Node ID from given document
        css (str): Inline CSS styles
    """
    doc = ctx.deps.document
    if not doc:
        raise ModelRetry("Missing document. Read document before calling generate_content_tool")

    element = doc.get_element_by_id(node_id)
    element.set("style", css)

    return ToolReturn(return_value=html.tostring(doc).decode())
