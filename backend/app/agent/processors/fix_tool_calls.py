from logging import getLogger

from pydantic_ai.messages import ModelMessage, ModelRequest, ToolReturnPart

logger = getLogger(__name__)


async def fix_tool_calls(messages: list[ModelMessage]):
    logger.warning("Running history processor")
    messages = list(messages)
    # Iterate backwards so insertions don't affect indices we haven't checked yet
    for i in range(len(messages) - 1, 0, -1):
        message = messages[i]
        prev_message = messages[i - 1]

        if not prev_message.parts or not message.parts:
            continue

        prev_part = prev_message.parts[-1]
        if prev_part.part_kind != "tool-call":
            continue
        if message.parts[0].part_kind in {"tool-return", "retry-prompt"}:
            continue
        tool_return_part = ToolReturnPart(
            tool_name=prev_part.tool_name,
            content="",
            tool_call_id=prev_part.tool_call_id,
        )
        messages.insert(i, ModelRequest([tool_return_part]))
    return messages
