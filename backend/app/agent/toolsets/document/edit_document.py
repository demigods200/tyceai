from typing import Literal

from lxml import html
from nanoid import generate
from pydantic_ai import ModelRetry, RunContext
from pydantic_ai.messages import ToolReturn

from app.agent.context import Dependencies


def edit_document_tool(
    ctx: RunContext[Dependencies],
    document_id: str | None,
    document_path: str | None,
    operation: Literal["insert_after", "delete", "replace"],
    node_ids: list[str],
    content: str,
):
    """
    Tool to create edit patch for a document.
    - If user asked to generate content from given attachment. Make exact copy of that attachment with requested changes.
    - DO NOT summarize content from given attachments.
    - Never miss any styling detail from current document or user's query.
    - If user requests filling up or completing a document. Always match current document formatting.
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
            Node IDs from given document.
            - Select the most appropriate node_ids for the given `operation`.
            - Node IDs must be contiguous in the document, i.e. they should be next to each other and in the order appearing in the document.
            - Do not select node_ids that are in child nodes of other node_ids.
        content (str):
            Content to insert or replace the generated `node_ids`.
            # Allowed Style Attributes
            | Style Attributes | Default          | Minimum |
            | ---------------- | ---------------  | ------- |
            | line-height      | 1.38             | 1.2     |
            | margin-top       | 10pt             | -       |
            | margin-bottom    | 10pt             | -       |
            | text-align       | left             | -       |
            | color            | from source node | -       |
            | font-size        | from source node | -       |
            | font-family      | from source node | -       |
            | text-indent      | 0pt              | -       |
            | margin-left      | 0pt              | -       |
            | margin-right     | 0pt              | -       |
            | padding-left     | 14.17pt          | -       |
            | border-top       | from source node | -       |
            | border-bottom    | from source node | -       |
            | border-left      | from source node | -       |
            | border-right     | from source node | -       |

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
            - If a provided template is poorly formatted, reformat it according to the current style and layout guidelines.
            - Do not generate empty paragraph tags or any tags without content.
            - Avoid outputting poorly formatted or unstyled content.
            - Never create tags without all the required/default attributes. Copy default attributes from the original nodes as needed.
            - Never use `<br>` tags for line breaks.
            - Use the `<hr>` tag to create horizontal lines.
            - Do not apply styles directly to `<ul>` or `<ol>`; instead, apply them to the contained `<li>` elements.
            - All text content must be wrapped in an appropriate tag; do not output raw text nodes outside tags.
            - Always create real `<ul>` or `<ol>` elements for list items rather than simulating lists with fake bullet text; do not use special characters, symbols, or manual indentations to replicate bullet or numbered lists.
            - Always wrap all list item (`<li>`) text content in a paragraph (`<p>`) tag. Never put text content directly inside a `<li>`; always use a paragraph inside the list item.
            - If the user requests a specific line-height, calculate the CSS value as: `[requested line height] * 6 / 5` and use the result as the CSS line-height.
            - Do not generate more than one paragraph under a list item (`<li>`). If additional content must be included, append it to the first paragraph within the list item rather than creating separate paragraphs.
            - Only use hexadecimal color codes for color attributes.
            - By default, set `li` elements to `padding-left: 14.17pt; margin-left: 35.43pt`.
            - If color, font-size, or font-family need to be applied to the entire paragraph or heading, apply these attributes directly to the paragraph or heading element.
            - If color, font-size, or font-family need to be applied to specific text parts, use `<span>` with those attributes.
            - Use `margin-top` and `margin-bottom` for spacing instead of empty or multiple line tags.
            - When editing a table, always choose the most specific table element that encompasses all the changes needed, avoiding unnecessary edits to parent or child elements. For example, edit a table row (`<tr>`) rather than individual cells if the entire row changes, or edit the entire table if all rows need modification, or edit a single cell if only that cell needs modification. But generally try to edit the more 'higher-level' elements in the following precedence: table > row > cell.
            - Space the document clearly and consistently using sensible spacing guidelines.
            - When you have PDF attachments, we extract the images from the PDF, follow the formatting in the extracted images as much as possible.
            - NEVER output JSON in content; Always use html.
            - DO NOT output anything other than HTML.
    """

    doc = ctx.deps.document
    if doc is None:
        raise ModelRetry("Missing document. Read document before calling edit_document_tool")

    if not node_ids:
        raise ModelRetry("node_ids list cannot be empty")

    if operation == "insert_after" and len(node_ids) != 1:
        raise ModelRetry("insert_after operation requires exactly one node_id")

    # Get all elements and validate they exist
    elements = []
    try:
        for node_id in node_ids:
            element = doc.get_element_by_id(node_id)
            elements.append(element)
    except KeyError as e:
        raise ModelRetry(f"Invalid node_id: {node_id}. Use node_id from latest document")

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
