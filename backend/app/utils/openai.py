import json

from openai.types.chat import ChatCompletionMessageParam

from app.db.models import ChatMessage


def format_messages(*, system_prompt: str, messages: list[ChatMessage]) -> list[ChatCompletionMessageParam]:
    """Format chat messages into the structure required by the LLM Completion API"""

    system_message: ChatCompletionMessageParam = {"role": "system", "content": system_prompt}

    formatted_messages: list[ChatCompletionMessageParam] = [system_message]
    for msg in messages:
        if msg.role == "user":
            formatted_messages.append({"role": "user", "content": msg.content})
        elif msg.role == "assistant":
            formatted_messages.append({"role": "assistant", "content": msg.content})
        elif msg.role == "tool":
            formatted_messages.append(
                {
                    "role": "assistant",
                    "content": None,
                    "tool_calls": [
                        {
                            "id": str(msg.id),
                            "type": "function",
                            "function": {"name": msg.name, "arguments": json.dumps(msg.args)},
                        }
                    ],
                }
            )
            formatted_messages.append({"role": "tool", "content": msg.content, "tool_call_id": str(msg.id)})

    return formatted_messages
