from typing import Literal

from openai import OpenAI
from pydantic import BaseModel

from models.chat import Message
from services.tools import edit_tool_response


class EditToolResponse(BaseModel):
    edit_operation_type: Literal["replace", "insert", "delete"]
    content: str
    json_pointer: str


"""
1. predict operation_type and location as tool_call, then generate the edit operation
2. generate the edit operation as tool_call directly, tool_message would show the applied edit
3. generate the edit operation as tool_call directly, tool_message would just say "Edit can be applied to the Editor."
"""


def edit_tool() -> str:
    return "Edit could be applied to the Editor by the user."


def edit_tool_old(messages: list[Message]) -> EditToolResponse:
    client = OpenAI()

    system_prompt = "You are helpful AI assistant, you need to generate a JSON object that is an edit operation on a block in the Tiptap Editor document."
    # Replace the system message with our custom system prompt
    for i, message in enumerate(messages):
        if message.role == "system":
            messages[i].content = system_prompt
            break
    else:
        # If no system message found, prepend one
        messages.insert(0, Message(role="system", content=system_prompt))

    completion = client.beta.chat.completions.parse(
        model="gpt-4o",
        messages=messages,
        response_format=edit_tool_response,
    )
    parsed_message = completion.choices[0].message.parsed
    print("parsed_message: ", parsed_message)

    if not parsed_message:
        raise ValueError()

    return EditToolResponse(**parsed_message)
