from pydantic_ai import RunContext
from pydantic_ai.tools import ToolDefinition

from app.agent.context import Dependencies
from app.models.chat import Edit


async def prepare_edit_tool(ctx: RunContext[Dependencies], tool_def: ToolDefinition) -> ToolDefinition | None:
    tool_def.parameters_json_schema["properties"]["document_id"]["enum"] = [ctx.deps.document_id]
    tool_def.parameters_json_schema["properties"]["document_path"]["enum"] = [ctx.deps.document_path]
    return tool_def


async def edit_tool(document_id: str | None, document_path: str | None, edits: list[Edit]) -> bool:
    """Tool to create edit patches for a document.
    - If user asked to generate content from given attachment. Make exact copy of that attachment with requested changes.
    - DO NOT summarize content from given attachments.
    - Never miss any styling detail from current document or user query.
    - If user requests filling up or completing a document. Always match current document formatting.
    - Try to understand whether user wants to create new section or just edit/append existing sections.
    - Think thoroughly before creating edits for the document.
    - Understand carefully whether user wants to edit existing content or create new one.
    - If user is asking to change style of some content "replace" current content with updated content.
    - If you have to extend a table then ALWAYS recreate entire table again.

    Args:
        document_id (str | None): The ID of the document to edit, in UUID format.
        document_path (str | None): The path of the document to edit, in string format.
        edits (list[Edit]): The list of edits to apply to the document.

    Returns:
        True if the edits were applied successfully, False otherwise.
    """
    return True
