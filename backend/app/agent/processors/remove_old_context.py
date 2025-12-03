import logging
import re
from dataclasses import replace

from pydantic_ai import format_as_xml
from pydantic_ai.messages import ModelMessage, ModelRequest, UserPromptPart

from app.utils.constants import CURRENT_DOCUMENT

logger = logging.getLogger(__name__)


def _extract_document_metadata(document_xml: str) -> dict[str, str | None]:
    """Extract id and filepath from a <current_document> XML block."""
    doc_id: str | None = None
    filepath: str | None = None

    # Extract id
    id_match = re.search(r"<id>(.*?)</id>", document_xml, re.DOTALL | re.IGNORECASE)
    if id_match:
        doc_id = id_match.group(1).strip()

    # Extract filepath
    filepath_match = re.search(r"<filepath>(.*?)</filepath>", document_xml, re.DOTALL | re.IGNORECASE)
    if filepath_match:
        filepath = filepath_match.group(1).strip()

    return {"id": doc_id, "filepath": filepath}


def _create_placeholder_document(document_id: str | None, filepath: str | None) -> str:
    """Create a placeholder document XML with metadata but without html_content."""
    tag_name = CURRENT_DOCUMENT.strip("<>")
    placeholder_content = {
        "id": document_id,
        "filepath": filepath,
        "html_content": f"Content was removed as it was outdated, refer to the most recent {CURRENT_DOCUMENT}",
    }
    return format_as_xml(placeholder_content, root_tag=tag_name)


def remove_old_document_context(messages: list[ModelMessage]) -> list[ModelMessage]:
    """
    Remove document context from all user messages except the most recent one that contains it.

    The document context appears in UserPromptPart content as XML with root_tag="current_document".
    This processor finds the most recent user message containing CURRENT_DOCUMENT and removes
    the document context from all older messages to reduce token usage.

    Old document contexts are replaced with placeholders that maintain document metadata
    (id, filepath) but replace html_content with a message directing to the most recent document.

    Args:
        messages: List of messages in the conversation history

    Returns:
        List of messages with document context removed from all but the most recent user message
    """
    if not messages:
        return messages

    # Pattern to match the Current Document XML block with any content
    # CURRENT_DOCUMENT already includes angle brackets like "<current_document>"
    tag_name = CURRENT_DOCUMENT.strip("<>")
    current_document_pattern = re.compile(
        rf"<{re.escape(tag_name)}\b[\s\S]*?</{re.escape(tag_name)}>",
        re.IGNORECASE,
    )

    # Find the index of the most recent ModelRequest (user message) containing document context
    most_recent_doc_index = -1

    for msg_idx in range(len(messages) - 1, -1, -1):
        message = messages[msg_idx]

        if isinstance(message, ModelRequest):
            for part in message.parts:
                if isinstance(part, UserPromptPart):
                    if isinstance(part.content, str):
                        if current_document_pattern.search(part.content):
                            most_recent_doc_index = msg_idx
                            break
                    elif isinstance(part.content, list):
                        for content_item in part.content:
                            if isinstance(content_item, str) and current_document_pattern.search(content_item):
                                most_recent_doc_index = msg_idx
                                break
                        if most_recent_doc_index != -1:
                            break
            if most_recent_doc_index != -1:
                break

    # If no document context found, return as is
    if most_recent_doc_index == -1:
        return messages

    # Create processed messages list
    processed_messages: list[ModelMessage] = []

    def replace_with_placeholder(content: str) -> str:
        """Replace CURRENT_DOCUMENT XML with a placeholder that preserves metadata."""
        match = current_document_pattern.search(content)
        if match:
            metadata = _extract_document_metadata(match.group(0))
            placeholder = _create_placeholder_document(metadata["id"], metadata["filepath"])
            return current_document_pattern.sub(placeholder, content)
        return content

    for msg_idx, message in enumerate(messages):
        if isinstance(message, ModelRequest):
            # Process UserPromptPart to replace document context with placeholder in older messages
            new_parts = []
            for part in message.parts:
                if isinstance(part, UserPromptPart) and msg_idx < most_recent_doc_index:
                    # Replace document context with placeholder in older messages
                    if isinstance(part.content, str):
                        replaced_content = replace_with_placeholder(part.content)
                        new_parts.append(replace(part, content=replaced_content))
                    elif isinstance(part.content, list):
                        replaced_contents = []
                        for content_item in part.content:
                            if isinstance(content_item, str):
                                replaced = replace_with_placeholder(content_item)
                                replaced_contents.append(replaced)
                            else:
                                replaced_contents.append(content_item)
                        new_parts.append(replace(part, content=replaced_contents))
                else:
                    # Keep parts as is for the most recent message or non-UserPromptPart
                    new_parts.append(part)

            if new_parts:
                processed_messages.append(ModelRequest(parts=new_parts))
        else:
            # Keep other message types (ModelResponse) as is
            processed_messages.append(message)

    logger.debug(
        f"History processor: Processed {len(messages)} messages, kept document context in message {most_recent_doc_index}"
    )

    return processed_messages
