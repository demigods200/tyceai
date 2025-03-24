from collections.abc import AsyncGenerator, Callable, Coroutine
import json
import logging
from typing import Any, Literal, TypedDict, Union
from openai.types.chat import ChatCompletionToolParam
import asyncio

from tools.registry import tool_registry


class ToolCall(TypedDict):
    id: str
    role: Literal["tool"]
    name: str
    args: dict[str, Any]
    content: str


typemap = {"str": "string", "int": "number", "float": "number", "bool": "boolean", "None": "null", "list": "array", "dict": "object"}


logger = logging.getLogger(__name__)

AsyncCallable = Callable[[list[ToolCall]], Coroutine[None, None, None]]


def create_openai_tool(fn: Callable[..., Any], ignore: list[str] | None = None) -> ChatCompletionToolParam:
    """
    Create OpenAI tool call schema from given function

    :param Callable[..., Any] fn: function to create tool call schema from
    :param list[str] ignore: ignored arguments from the schema

    :return: OpenAI tool call schema
    """

    if not ignore:
        ignore = []
    assert fn.__doc__ is not None
    [description, arguments] = fn.__doc__.strip().split("\n\n")

    props = {}
    required = []
    for argument in arguments.splitlines():
        argument = argument.strip()
        if not argument.startswith(":param"):
            continue
        argument = argument.lstrip(":param ")
        [arg, argdesc] = argument.split(":")
        [argtype, argname] = arg.split(" ")
        argname = argname.rstrip(":")
        if argname in ignore:
            continue
        props[argname] = {"type": typemap.get(argtype), "description": argdesc.strip()}
        if "Optional" not in argtype:
            required.append(argname)

    tool = ChatCompletionToolParam(
        type="function",
        function={
                "name": fn.__name__,
                "description": description,
                "parameters": {"type": "object", "properties": props, "required": required},
            },
    )

    return tool

async def execute_tool_calls(fn_calls: list[dict[str, Any]], tool_registry: dict[str, Callable[..., Any]], callback: AsyncCallable | None = None, **kwargs) -> AsyncGenerator[dict[str, Any], None]:
    """
    Execute the extracted tool calls

    :param fn_calls: List of tool calls to execute
    :param callback: Callback function to call after execution
    :param kwargs: Additional arguments to pass to the tool functions
    :return: Generator yielding the updated tool calls as JSON
    """
    for call in fn_calls:
        fn = tool_registry.get(call["function"]["name"])
        if not fn:
            raise Exception(
                f"OpenAI tool {call['name']} not found, Check if you have registered the tools in tools/registry.py"
            )
        logger.warning(call)

        if asyncio.iscoroutinefunction(fn):
            result = await fn(**json.loads(call["function"]["arguments"]), **kwargs)
        else:
            result = fn(**json.loads(call["function"]["arguments"]), **kwargs)

        # Convert Pydantic models to dict before serializing
        if hasattr(result, "model_dump"):  # Pydantic v2
            result_data = result.model_dump()
        else:
            result_data = result

        fn_output = {
            "id": call["id"],
            "name": call["function"]["name"],
            "content": json.dumps(result_data) if not isinstance(result_data, str) else result_data
        }
        yield fn_output
        if callback:
            await callback(fn_calls)
