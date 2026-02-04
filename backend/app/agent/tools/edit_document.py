from logging import getLogger
from typing import Literal

from lxml import html
from nanoid import generate
from pydantic import BaseModel, Field
from pydantic_ai import RunContext
from pydantic_ai.exceptions import ModelRetry
from pydantic_ai.tools import ToolDenied

from app.agent.context import Dependencies
from app.utils.constants import CURRENT_DOCUMENT, ID_TARGET_TAGS, USER_INSTRUCTIONS

logger = getLogger(__name__)


content_prompt = """
            HTML content to insert or replace with. Required for 'insert_after' and 'replace' operations, not needed for 'delete' operations.
            - DO NOT output any Markdown anywhere, only HTML!
            - Must be valid HTML following all content generation rules:

            # Supported HTML Tags and Attributes that you are allowed to generate in the table below, DO NOT generate any other tags or attributes apart from these:
            | Tag                    | Attributes                                             | Style Attributes                                                                      |
            | ---------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------- |
            | p                      | N/A                                                    | color, font-family, font-size, line-height, margin-bottom, margin-left, margin-right, margin-top, text-align, text-indent |
            | h1, h2, h3, h4, h5, h6 | N/A                                                    | color, font-family, font-size, line-height, margin-bottom, margin-left, margin-right, margin-top, text-align, text-indent |
            | ul                     | start                                                  | list-style-type                                                                       |
            | ol                     | start                                                  | list-style-type                                                                       |
            | li                     | absoluteFirstLineIndent, absoluteLeftIndent            | line-height, margin-bottom, margin-left, margin-top, padding-left                     |
            | table                  | N/A                                                    | margin-left                                                                           |
            | tr                     | N/A                                                    | height                                                                                |
            | th                     | colspan, colwidth, rowspan                             | background, border-bottom, border-left, border-right, border-top, color, margin-bottom, margin-left, margin-right, margin-top, vertical-align |
            | td                     | colspan, colwidth, rowspan                             | background, border-bottom, border-left, border-right, border-top, color, margin-bottom, margin-left, margin-right, margin-top, vertical-align |
            | hr                     | N/A                                                    | N/A                                                                                   |
            | blockquote             | N/A                                                    | N/A                                                                                   |
            | span                   | N/A                                                    | color, font-family, font-size                                                         |
            | strong                 | N/A                                                    | N/A                                                                                   |
            | em                     | N/A                                                    | N/A                                                                                   |
            | u                      | N/A                                                    | N/A                                                                                   |
            | s                      | N/A                                                    | N/A                                                                                   |
            | sub                    | N/A                                                    | N/A                                                                                   |
            | sup                    | N/A                                                    | N/A                                                                                   |
            | a                      | class, href, rel, target                               | N/A                                                                                   |
            | img                    | data-key, height, width, wrapstyle, margintop, marginbottom, marginleft, marginright, offsettop, offsetleft | N/A                |

            # Rules

            - Always generate relevant and complete HTML content based on the `operation_type`.
            - When filling in templates or documents, generate ALL content in full. DO NOT summarize, skip, omit, or truncate any sections. Every section, paragraph, and detail must be included completely.
            - When generating content from attached or current document that is used as a reference or template, follow the formatting and style of the original document reference/template EXACTLY, including empty paragraph lines.
            - Do not generate any tags without content (unless it's empty paragraph tag that signifies empty line) or text without any tags.
            - Avoid outputting HTML without formatting (i.e. without inline styles).
            - Never create tags without all the required/default attributes. Copy default attributes from the original document's nodes as needed.
            - All text content must be wrapped in an appropriate tag; do not output raw text nodes outside tags.
            - Never use `<br>` tags for line breaks. Instead use `<p>` tags with empty content to create empty paragraph lines.
            - Use the `<hr>` tag to create horizontal lines.
            - Do not apply styles directly to `<ul>` or `<ol>`; instead, apply them to the contained `<li>` elements.
            - Always create real `<ul>` or `<ol>` elements for list items rather than simulating lists with fake bullet text; do not use special characters, symbols, or manual indentations to replicate bullet or numbered lists.
            - Always wrap all list item (`<li>`) text content in a paragraph (`<p>`) tag. Never put text content directly inside a `<li>`; always use a paragraph inside the list item.
            - In cases when user's '{USER_INSTRUCTIONS}' requests a specific line-height, calculate the CSS value as: `[requested line height] * 6 / 5` and use the result as the CSS line-height.
            - Do not generate more than one paragraph under a list item (`<li>`). If additional content must be included, append it to the first paragraph within the list item rather than creating separate paragraphs.
            - Only use hexadecimal color codes for color attributes.
            - By default, set `li` elements to `padding-left: 14.17pt; margin-left: 35.43pt`.
            - If color, font-size, or font-family need to be applied to the entire paragraph or heading, apply these attributes directly to the paragraph or heading element.
            - If color, font-size, or font-family need to be applied to specific text parts, use `<span>` with those attributes.
            - When editing a table, always choose the most specific table element that encompasses all the changes needed, avoiding unnecessary edits to parent or child elements. For example, edit a table row (`<tr>`) rather than individual cells if the entire row changes, or edit the entire table if all rows need modification. You cannot edit individual cells in a table.
            - When editing or regenerating a table, always follow the original formatting and styling of the table as much as possible.
            - Space the document clearly and consistently using sensible spacing guidelines.
            - When you have PDF attachments, we extract the images from the PDF, follow the formatting in the extracted images as much as possible.
            - NEVER output JSON in content; Always use html instead.
            - DO NOT output anything other than HTML.
            - DO NOT output any Tyce Citations
"""


class Edit(BaseModel):
    operation: Literal["insert_after", "delete", "replace"] = Field(
        description=(
            "Type of operation to perform on the document node. "
            "'insert_after': Insert new content after the specified node. "
            "'replace': Replace the node's content with new content. "
            "'delete': Remove the node from the document (no content needed)."
        )
    )
    node_id: str = Field(
        description=(
            f"The ID of the node to operate on. Use IDs from {CURRENT_DOCUMENT} if it's the first tool call, if it's subsequent tool call then use IDs from `valid_node_ids` from previous tool call."
            "DO NOT invent new node IDs. "
            "Select the most appropriate node for the operation (paragraph, heading, list, table, etc.)."
        )
    )
    content: str = Field(default="", description=content_prompt)


def _parse_and_add_ids(content: str) -> html.HtmlElement:
    """Parse HTML content and add unique IDs to editable elements."""
    new_element = html.fromstring(content)
    for elem in new_element.iter(ID_TARGET_TAGS):
        elem.set("id", generate(size=8))
    return new_element


def _get_valid_node_ids(doc: html.HtmlElement) -> list[str]:
    """Extract all valid node IDs from the document that can be used for subsequent edits."""
    ids = []
    for elem in doc.iter():
        if elem.tag in ID_TARGET_TAGS:
            node_id = elem.get("id")
            if node_id:
                ids.append(node_id)
    return ids


tool_prompt = f"""
    Tool to create a single edit patch for a document. Each tool call performs ONE edit operation on a single node.
    Call this tool multiple times to make multiple edits on multiple nodes - you can think and plan between tool calls.

    - If user asked to generate content from given attachment. Make exact copy of that attachment with requested changes.
    - DO NOT summarize content from given attachments.
    - Never miss any styling detail from '{CURRENT_DOCUMENT}' or user's query.
    - If '{USER_INSTRUCTIONS}' requests filling up or completing a document. Always match formatting/styling of the most relevant document.
    - Try to understand whether user wants to create new section or just edit/append existing sections.
    - Think thoroughly before creating edits for the document.
    - Understand carefully whether user wants to edit existing content or create new one.
    - If user is asking to change style of some content "replace" current content with updated content.
    - If you have to extend a table then ALWAYS recreate entire table again.
    - `<del>`, `<ins>` and `<div data-type='modification'>` tags are used to describe previous changes that you made as deletion, insertion and modification/replace respectively.

    **PLANNING YOUR EDITS:**
    - Think in terms of sections or logical groups of content (e.g., "Introduction section", "Requirements table", "Summary section")
    - Each tool call performs ONE edit on ONE node id - call the tool multiple times for multiple edits on multiple nodes.
    - Edits are processed SEQUENTIALLY in order you generate them - each edit modifies the document, and the next edit operates on the modified document.
    - You can think and plan between tool calls to decide on the next edit based on the updated document state
    - Use `valid_node_ids` from the previous tool response to reference newly created nodes in subsequent edits
    - Note that a single `content` can generate a list of nodes (i.e. a Fragment), do that when you are generating consecutive content instead of doing multiple tool calls.

    Args:
        document_id (str | None): The ID of the document to edit, in UUID format.
        document_path (str | None): The path of the document to edit, in string format.
        edit (Edit): The edit operation to apply to the {CURRENT_DOCUMENT}.

            Each Edit has:
            - operation (str): Type of operation - "insert_after", "replace", or "delete"
            - node_id (str): Single node ID to operate on from the latest {CURRENT_DOCUMENT}
            - content (str): HTML content to insert or replace (not needed for delete operations)

            **SELECTING NODE_IDS:**
            - Each Edit operates on exactly ONE node_id
            - Select the most appropriate node for the operation (paragraph, heading, list, table, etc.)
            - You can select node id from: "{CURRENT_DOCUMENT}" if it's a first tool call, or "valid_node_ids" from previous tool call if it's a subsequent tool call.
            - For tables: prefer editing at the table level if changing multiple rows, or at row level if changing multiple cells

            **MULTIPLE TOOL CALLS EXAMPLES:**

            Example 1 - Editing multiple paragraphs requires multiple tool calls:
            ```
            # First tool call
            edit_document_tool(edit=Edit(operation="replace", node_id="a7k9m2x1", content="<p>New content for first paragraph</p>"))
            # Second tool call
            edit_document_tool(edit=Edit(operation="replace", node_id="b3n8p5q2", content="<p>New content for second paragraph</p>"))
            # Third tool call - can use node_id from valid_node_ids if b3n8p5q2 was replaced
            edit_document_tool(edit=Edit(operation="insert_after", node_id="c4r7t9w6", content="<p>Additional new paragraph</p>"))
            ```

            Example 2 - Complex multi-operation workflow (delete, insert_after, replace):
            ```
            # First tool call - Delete an outdated section
            edit_document_tool(edit=Edit(operation="delete", node_id="d5s8u1v3"))
            # Second tool call - Insert new content after a specific heading
            edit_document_tool(edit=Edit(operation="insert_after", node_id="e6t9w2x4", content="<p>This is a new paragraph inserted after the heading.</p>"))
            # Third tool call - Replace an existing table with updated data
            edit_document_tool(edit=Edit(operation="replace", node_id="f7u1y3z5", content="<table><tr><td>Updated</td><td>Table</td></tr></table>"))
            # Fourth tool call - Use node_id from valid_node_ids returned by previous tool call
            edit_document_tool(edit=Edit(operation="insert_after", node_id="g8v2a4b6", content="<p>Follow-up content after the new table.</p>"))
            ```
"""


def edit_document_tool(
    ctx: RunContext[Dependencies],
    document_id: str | None,
    document_path: str | None,
    edit: Edit,
):
    doc = ctx.deps.document
    if doc is None:
        logger.warning(f"Cannot call the edit tool without a {CURRENT_DOCUMENT} tag.")
        return ToolDenied(f"Cannot call the edit tool without a {CURRENT_DOCUMENT} tag.")

    try:
        element = doc.get_element_by_id(edit.node_id)
    except KeyError:
        logger.warning(f"Node {edit.node_id} not found in the document. Retrying request...")
        raise ModelRetry(f"Node {edit.node_id} not found in the document. Use a valid node_id from the document.")

    edit_result = {
        "operation": edit.operation,
        "node_id": edit.node_id,
    }

    match edit.operation:
        case "insert_after":
            if not edit.content:
                logger.warning(
                    f"content is required for {edit.operation} operation on node_id: {edit.node_id}. Retrying request..."
                )
                raise ModelRetry(f"content is required for {edit.operation} operation on node_id: {edit.node_id}")

            new_element = _parse_and_add_ids(edit.content)
            element.addnext(new_element)
            edit_result["content"] = html.tostring(new_element).decode()

        case "replace":
            if not edit.content:
                logger.warning(
                    f"content is required for {edit.operation} operation on node_id: {edit.node_id}. Retrying request..."
                )
                raise ModelRetry(f"content is required for {edit.operation} operation on node_id: {edit.node_id}")

            # Capture the old content before replacing
            content_to_remove = html.tostring(element).decode()

            new_element = _parse_and_add_ids(edit.content)
            parent = element.getparent()
            if parent is not None:
                parent.replace(element, new_element)
            else:
                logger.warning(f"Cannot replace root element with node_id: {edit.node_id}. Retrying request...")
                raise ModelRetry(f"Cannot replace root element with node_id: {edit.node_id}")

            edit_result["content"] = html.tostring(new_element).decode()
            edit_result["content_to_remove"] = content_to_remove

        case "delete":
            content_to_remove = html.tostring(element).decode()
            element.drop_tree()
            edit_result["content_to_remove"] = content_to_remove

    # This will persist for subsequent tool calls in the same agent.iter()
    doc_html = html.tostring(doc).decode()
    ctx.deps.document = html.fromstring(doc_html)

    valid_node_ids = _get_valid_node_ids(ctx.deps.document)

    return {
        "document_id": document_id,
        "document_path": document_path,
        "edit": edit_result,
        "valid_node_ids": valid_node_ids,
    }


edit_document_tool.__doc__ = tool_prompt  # docstring couldn't accept f-strings, so assign manually...
