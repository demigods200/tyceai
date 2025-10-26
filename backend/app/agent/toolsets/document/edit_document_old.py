from logging import getLogger
from typing import Literal

from lxml import html
from nanoid import generate
from pydantic_ai import ModelRetry, RunContext
from pydantic_ai.messages import ToolReturn

from app.agent.context import Dependencies
from app.utils.constants import CURRENT_DOCUMENT, USER_INSTRUCTIONS

logger = getLogger(__name__)


def _validate_and_get_elements(doc: html.HtmlElement, node_ids: list[str]) -> list[html.HtmlElement]:
    """
    Resolve node_ids to elements and validate:
    - All exist
    - No parent-child relationships among selected nodes
    - If more than one node: they are siblings under the same parent and contiguous
    Returns the list of elements in the same order as provided by node_ids.
    """
    if not node_ids:
        raise ModelRetry("node_ids list cannot be empty")

    elements: list[html.HtmlElement] = []
    try:
        for node_id in node_ids:
            elements.append(doc.get_element_by_id(node_id))
    except KeyError:
        logger.error(f"Invalid node_id: {node_ids}. Use node_id from latest document")
        raise ModelRetry(f"Invalid node_id: {node_ids}. Use node_id from latest document")

    if len(elements) == 1:
        return elements

    # Ensure no element is an ancestor/descendant of another
    for i, elem_i in enumerate(elements):
        for j, elem_j in enumerate(elements):
            if i == j:
                continue
            if elem_i in elem_j.iterancestors():
                logger.error(
                    f"Invalid node selection: node_id '{node_ids[j]}' is a child of node_id '{node_ids[i]}'. Do not select nodes that are children of other selected nodes."
                )
                raise ModelRetry(
                    f"Invalid node selection: node_id '{node_ids[j]}' is a child of node_id '{node_ids[i]}'. "
                    "Do not select nodes that are children of other selected nodes."
                )

    # For multiple nodes: must share same parent and be contiguous siblings
    parent = elements[0].getparent()
    logger.info(f"Parent: {parent}")
    if parent is None:
        logger.error("Cannot operate on root element with multiple nodes")
        raise ModelRetry("Cannot operate on root element with multiple nodes")

    for i, el in enumerate(elements):
        if el.getparent() != parent:
            logger.error(
                f"Invalid node selection: nodes must be siblings (same parent). node_id '{node_ids[i]}' has a different parent than the first node."
            )
            raise ModelRetry(
                f"Invalid node selection: nodes must be siblings (same parent). "
                f"node_id '{node_ids[i]}' has a different parent than the first node."
            )

    siblings = list(parent)
    indices: list[int] = []
    for i, el in enumerate(elements):
        try:
            indices.append(siblings.index(el))
        except ValueError:
            logger.error(f"Cannot find node_id '{node_ids[i]}' in parent's children")
            raise ModelRetry(f"Cannot find node_id '{node_ids[i]}' in parent's children")

    indices.sort()
    for i in range(len(indices) - 1):
        if indices[i + 1] - indices[i] != 1:
            logger.error(
                f"Invalid node selection: nodes must be contiguous (next to each other in the document). node_id '{node_ids[i]}' and node_id '{node_ids[i + 1]}' are not contiguous."
            )
            raise ModelRetry("Invalid node selection: nodes must be contiguous (next to each other in the document).")

    return elements


tool_prompt = f"""
    Tool to create edit patch for a document.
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

    Args:
        document_id (str | None): The ID of the document to edit, in UUID format.
        document_path (str | None): The path of the document to edit, in string format.
        operation (str):
            Type of operation to perform on the document.
            - insert_after: Insert the `content` after the single `node_ids`. Only one node_id is allowed.
            - replace: Replace the content of the `node_ids` with the `content`. Multiple node_ids are allowed.
            - delete: Delete the existing content of the `node_ids`. No `content` needs to be generated. Multiple node_ids are allowed.
        node_ids (list[str]):
            Node IDs from given document to operate on.

            **CRITICAL RULES FOR SELECTING NODE_IDS:**
            - For `insert_after`: Select EXACTLY ONE node_id.
            - For `replace` or `delete`: You can select 1 to 6 node_ids.
            - ALL selected nodes MUST be siblings (direct children of the same parent element).
            - If selecting multiple nodes, they MUST be contiguous (appear next to each other in sequence with no gaps).
            - NEVER select a parent node and its child node together.
            - NEVER select nodes from different sections or parent containers.

            **HOW TO VERIFY YOUR SELECTION:**
            1. Check that all selected nodes appear at the same indentation level in the document structure.
            2. If selecting multiple nodes, verify they appear consecutively in the document with no other elements between them.
            3. Ensure none of the selected nodes contain any other selected nodes as children.

            **EXAMPLES:**
            Valid selections:
            - Single node: `["node_123"]` - Always valid
            - Multiple siblings: `["node_123", "node_124", "node_125"]` - Valid if these 3 nodes are consecutive children of the same parent

            Invalid selections:
            - Parent and child: `["section_1", "paragraph_in_section_1"]` - INVALID: one contains the other
            - Non-siblings: `["section_1_paragraph", "section_2_paragraph"]` - INVALID: different parents
            - Non-contiguous: `["para_1", "para_3"]` - INVALID: para_2 is between them

            **BEST PRACTICE:** When in doubt, select fewer nodes or just a single node. You can always make multiple edit calls.
        content (str):
            Content to insert or replace the generated `node_ids`.

            # Allowed Attributes
            | Tag                    | Attributes                 | Style Attributes                                                                                                          |
            | ---------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
            | p                      | N/A                        | line-height, margin-top, margin-bottom, text-align, font-size, font-family, color, text-indent, margin-left, margin-right |
            | h1, h2, h3, h4, h5, h6 | N/A                        | line-height, margin-top, margin-bottom, text-align, font-size, font-family, color, text-indent, margin-left, margin-right |
            | li                     | N/A                        | padding-left, margin-left, margin-right, line-height                                                                      |
            | span                   | N/A                        | color, font-size, font-family                                                                                             |
            | table                  | N/A                        | N/A                                                                                                                       |
            | tr                     | N/A                        | N/A                                                                                                                       |
            | th                     | colspan, rowspan, colwidth | color, background, border-top, border-bottom, border-left, border-right                                                   |
            | td                     | colspan, rowspan, colwidth | color, background, border-top, border-bottom, border-left, border-right                                                   |
            | hr                     | N/A                        | N/A                                                                                                                       |

            # Rules

            - Always generate relevant and complete HTML content based on the `operation_type`.
            - When filling templates or documents, Do not summarize or omit any content.
            - Do not generate empty paragraph tags or any tags without content.
            - Avoid outputting poorly formatted or unstyled content.
            - Never create tags without all the required/default attributes. Copy default attributes from the original document's nodes as needed.
            - When generating content from attached or current document that is used as a reference or template, follow the formatting and style of the original document reference/template as much as possible, including empty paragraph lines.
            - All text content must be wrapped in an appropriate tag; do not output raw text nodes outside tags.
            - Never use `<br>` tags for line breaks. Instead use `<p>` tags with empty content to create empty paragraph lines.
            - Use the `<hr>` tag to create horizontal lines.
            - Do not apply styles directly to `<ul>` or `<ol>`; instead, apply them to the contained `<li>` elements.
            - Always create real `<ul>` or `<ol>` elements for list items rather than simulating lists with fake bullet text; do not use special characters, symbols, or manual indentations to replicate bullet or numbered lists.
            - Always wrap all list item (`<li>`) text content in a paragraph (`<p>`) tag. Never put text content directly inside a `<li>`; always use a paragraph inside the list item.
            - If the '{USER_INSTRUCTIONS}' requests a specific line-height, calculate the CSS value as: `[requested line height] * 6 / 5` and use the result as the CSS line-height.
            - Do not generate more than one paragraph under a list item (`<li>`). If additional content must be included, append it to the first paragraph within the list item rather than creating separate paragraphs.
            - Only use hexadecimal color codes for color attributes.
            - By default, set `li` elements to `padding-left: 14.17pt; margin-left: 35.43pt`.
            - If color, font-size, or font-family need to be applied to the entire paragraph or heading, apply these attributes directly to the paragraph or heading element.
            - If color, font-size, or font-family need to be applied to specific text parts, use `<span>` with those attributes.
            - Use `margin-top` and `margin-bottom` for spacing instead of empty or multiple line tags.
            - When editing a table, always choose the most specific table element that encompasses all the changes needed, avoiding unnecessary edits to parent or child elements. For example, edit a table row (`<tr>`) rather than individual cells if the entire row changes, or edit the entire table if all rows need modification, or edit a single cell if only that cell needs modification. But generally try to edit the more 'higher-level' elements in the following precedence: table > row > cell.
            - Space the document clearly and consistently using sensible spacing guidelines.
            - When you have PDF attachments, we extract the images from the PDF, follow the formatting in the extracted images as much as possible.
            - NEVER output JSON in content; Always use html instead.
            - DO NOT output anything other than HTML.
"""


def edit_document_tool_old(
    ctx: RunContext[Dependencies],
    document_id: str | None,
    document_path: str | None,
    operation: Literal["insert_after", "delete", "replace"],
    node_ids: list[str],
    content: str,
):
    doc = ctx.deps.document
    if doc is None:
        raise ModelRetry("Missing document. Read document before calling edit_document_tool")

    if operation == "insert_after" and len(node_ids) != 1:
        raise ModelRetry("insert_after operation requires exactly one node_id")

    elements = _validate_and_get_elements(doc, node_ids)

    # Track content to remove for delete operations
    content_to_remove = None
    if operation == "delete":
        content_to_remove = "".join([html.tostring(element).decode() for element in elements])

    # Parse new content and add IDs (not needed for delete)
    new_element = None
    if operation != "delete":
        new_element = html.fromstring(content or "<p></p>")

        editable_tags = ["p", "h1", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li", "table"]
        for element in new_element.iter(editable_tags):
            element.set("id", generate(size=8))

    match operation:
        case "insert_after":
            elements[0].addnext(new_element)
        case "replace":
            # Delete all elements except the last
            for element in elements[:-1]:
                element.drop_tree()
            # Replace the last element with new content
            last_element = elements[-1]
            parent = last_element.getparent()
            if parent is not None:
                parent.replace(last_element, new_element)
        case "delete":
            for element in elements:
                element.drop_tree()

    return_value = {
        "document_id": document_id,
        "document_path": document_path,
        "node_ids": node_ids,
        "operation": operation,
    }

    if new_element is not None:
        return_value["content"] = html.tostring(new_element)

    if content_to_remove:
        return_value["content_to_remove"] = content_to_remove

    return ToolReturn(
        return_value=return_value,
        content=html.tostring(doc).decode(),
    )


edit_document_tool_old.__doc__ = tool_prompt  # docstring couldn't accept f-strings, so assign manually...
