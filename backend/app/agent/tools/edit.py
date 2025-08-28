from pydantic_ai import RunContext
from pydantic_ai.tools import ToolDefinition

from app.agent.context import Dependencies
from app.models.chat import Edit


async def prepare_edit_tool(ctx: RunContext[Dependencies], tool_def: ToolDefinition) -> ToolDefinition | None:
    tool_def.parameters_json_schema["properties"]["document_id"]["enum"] = [ctx.deps.document_id]
    tool_def.parameters_json_schema["properties"]["document_path"]["enum"] = [ctx.deps.document_path]
    return tool_def


async def edit_tool(document_id: str | None, document_path: str | None, edits: list[Edit]):
    """
    Tool to create edit patches for file

    Arguments:
        edits: YOU MUST follow the plan carefully. DO NOT STOP until plan is executed completely. If you have to add/update multiple nodes, paragraph, or block create separate edits for each. Create an edit only if node requires updating Always create multiple edits if user is asking to edit parent node or document needs to update more than one node. DO NOT create multiple nodes in one edit. Follow the document_context structure while creating edits. Each node can only have one content
    """
    return True
