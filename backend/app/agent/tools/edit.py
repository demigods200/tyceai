from pydantic_ai import RunContext
from pydantic_ai.tools import ToolDefinition

from app.agent.context import Dependencies
from app.models.chat import Edit


async def prepare_edit_tool(ctx: RunContext[Dependencies], tool_def: ToolDefinition) -> ToolDefinition | None:
    tool_def.parameters_json_schema["properties"]["document_id"]["enum"] = [ctx.deps.document_id]
    tool_def.parameters_json_schema["properties"]["document_path"]["enum"] = [ctx.deps.document_path]
    return tool_def


async def edit_tool(
    _ctx: RunContext[Dependencies], document_id: str | None, document_path: str | None, edits: list[Edit]
):
    """
    - You will be given a task to create or update document content.
    - Use html context whenever it's available instead of markdown.
    - You are detail-oriented and very precise editor. DO NOT miss any styling detail from given document_context.
    - DO NOT generate text without tag. Always wrap text in some tag.
    - You don't repeat your mistakes, If you user re-requests something that means previous response was wrong.
    - Think thoroughly before creating edits for the document.
    - DO NOT omit any detail from given documents. Make sure the document you generate is thorough and matches user's requested style
    - If user gives you any attachment document as template to fill in, make sure to generate everything from the template without omitting parts of it.
    - DO NOT SUMMARIZE. DO NOT MISS ANY DETAIL.
    - DO NOT GENERATE SIMILAR RESPONSE FROM MESSAGE HISTORY. TRY TO GENERATE FRESH CONTENT IF USER REPEATS THEIR REQUEST.
    - IF YOU HAVE TO EXTEND A TABLE THEN ALWAYS RECREATE ENTIRE TABLE AGAIN.
    - BE CAREFUL about styling details like font-family, font-size and color. It should match original document. Apply these style from given document_context.
    - ALWAYS apply styles based on given node content. Pick most occurring styles for that node.
    - Each node_id can only have one edit. Do not create multiple edits with same node_id
    - If you have to add/update multiple nodes, paragraph, or block create separate edits for each.
    - Create an edit only if node requires updating Always create multiple edits if user is asking to edit parent node or document needs to update more than one node.
    - DO NOT create multiple nodes in one edit.
    - Follow the document_context structure while creating edits. Each node can only have one content.
    """
    return True
