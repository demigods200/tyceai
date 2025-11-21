import logging
import re
from dataclasses import replace

from pydantic_ai import format_as_xml
from pydantic_ai.messages import ModelMessage, ModelRequest, ModelResponse, ToolReturnPart, UserPromptPart

from app.utils.constants import CURRENT_DOCUMENT

logger = logging.getLogger(__name__)


def _extract_document_metadata(document_xml: str) -> dict[str, str | None]:
    """Extract id and filepath from a <Current Document> XML block."""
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
    """Create a placeholder document XML with metadata but outdated content message."""
    # CURRENT_DOCUMENT already has angle brackets like "<current_document>", strip them for root_tag
    tag_name = CURRENT_DOCUMENT.strip("<>")
    placeholder_content = {
        "id": document_id,
        "filepath": filepath,
        "html_content": f"Content was removed as it was outdated, refer to the most recent {CURRENT_DOCUMENT}",
    }
    return format_as_xml(placeholder_content, root_tag=tag_name)


def remove_old_document_context(messages: list[ModelMessage]) -> list[ModelMessage]:
    """
    Remove document context from all messages except the most recent one.

    The document context can appear in two places:
    1. In UserPromptPart content as XML with root_tag="Current Document"
    2. In ToolReturnPart content as raw HTML (from edit_document_tool returns)

    Old document contexts are replaced with placeholders that maintain document metadata
    (id, filepath) but replace html_content with a message directing to the most recent document.

    Args:
        messages: List of messages in the conversation history

    Returns:
        List of messages with document context removed from all but the most recent occurrence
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

    # Find the index of the most recent message containing document context
    # and extract document metadata (id, filepath) from the most recent XML with metadata
    most_recent_doc_index = -1
    document_metadata: dict[str, str | None] = {"id": None, "filepath": None}

    for msg_idx in range(len(messages) - 1, -1, -1):
        message = messages[msg_idx]
        found_in_message = False
        doc_xml: str | None = None

        if isinstance(message, ModelRequest):
            for part in message.parts:
                if isinstance(part, UserPromptPart):
                    if isinstance(part.content, str):
                        match = current_document_pattern.search(part.content)
                        if match:
                            found_in_message = True
                            doc_xml = match.group(0)
                            break
                    elif isinstance(part.content, list):
                        for content_item in part.content:
                            if isinstance(content_item, str):
                                match = current_document_pattern.search(content_item)
                                if match:
                                    found_in_message = True
                                    doc_xml = match.group(0)
                                    break
                        if found_in_message:
                            break

        elif isinstance(message, ModelResponse):
            for part in message.parts:
                if isinstance(part, ToolReturnPart) and part.tool_name == "edit_document_tool":
                    # ToolReturnPart.content contains the full document HTML from edit_document_tool
                    if isinstance(part.content, str) and part.content.strip().startswith("<"):
                        found_in_message = True
                        # Tool return has raw HTML without metadata, we'll search earlier messages for metadata
                        break

        if found_in_message:
            # Remember the most recent document index (only set it once)
            if most_recent_doc_index == -1:
                most_recent_doc_index = msg_idx

            # Extract metadata if we found it in XML format
            if doc_xml:
                document_metadata = _extract_document_metadata(doc_xml)
                # If we have metadata, we're done
                if document_metadata["id"] or document_metadata["filepath"]:
                    break

    # If no document context found, return as is
    if most_recent_doc_index == -1:
        return messages

    # Create processed messages list
    processed_messages: list[ModelMessage] = []

    for msg_idx, message in enumerate(messages):
        if isinstance(message, ModelRequest):
            # Process UserPromptPart to remove document context
            new_parts = []
            for part in message.parts:
                if isinstance(part, UserPromptPart):
                    # Keep this message's document context only if it's the most recent message
                    if msg_idx != most_recent_doc_index:
                        # Remove document context from this part
                        if isinstance(part.content, str):
                            cleaned_content = current_document_pattern.sub("", part.content).strip()
                            if cleaned_content:  # Only keep part if there's content left
                                new_parts.append(replace(part, content=cleaned_content))
                        elif isinstance(part.content, list):
                            cleaned_contents = []
                            for content_item in part.content:
                                if isinstance(content_item, str):
                                    cleaned = current_document_pattern.sub("", content_item).strip()
                                    if cleaned:
                                        cleaned_contents.append(cleaned)
                                else:
                                    cleaned_contents.append(content_item)
                            if cleaned_contents:
                                new_parts.append(replace(part, content=cleaned_contents))
                    else:
                        # This is the most recent message, keep all parts as is
                        new_parts.append(part)
                else:
                    # Keep non-UserPromptPart parts as is
                    new_parts.append(part)

            if new_parts:
                processed_messages.append(ModelRequest(parts=new_parts))

        elif isinstance(message, ModelResponse):
            # Process ToolReturnPart to remove full document HTML from edit_document_tool
            new_parts = []
            for part in message.parts:
                if isinstance(part, ToolReturnPart) and part.tool_name == "edit_document_tool":
                    # Keep this tool return's document only if it's the most recent message
                    if msg_idx != most_recent_doc_index:
                        # Replace the full document HTML with a placeholder
                        if isinstance(part.content, str) and part.content.strip().startswith("<"):
                            placeholder = _create_placeholder_document(
                                document_metadata["id"], document_metadata["filepath"]
                            )
                            new_parts.append(replace(part, content=placeholder))
                        else:
                            new_parts.append(part)
                    else:
                        # This is the most recent message, keep all parts as is
                        new_parts.append(part)
                else:
                    # Keep non-edit_document_tool parts as is
                    new_parts.append(part)

            if new_parts:
                processed_messages.append(
                    ModelResponse(
                        parts=new_parts,
                        model_name=message.model_name,
                        timestamp=message.timestamp,
                        usage=message.usage,
                    )
                )
        else:
            # Keep other message types as is
            processed_messages.append(message)

    logger.debug(
        f"History processor: Processed {len(messages)} messages, kept document context in message {most_recent_doc_index}"
    )

    return processed_messages
