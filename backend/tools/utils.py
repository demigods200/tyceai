from collections.abc import AsyncGenerator, Callable, Generator, Coroutine
import json
import logging
from typing import Any, Literal, TypedDict
from openai import Stream
from openai.types.chat import ChatCompletionChunk, ChatCompletionToolParam

from tools.registry import tool_registry


class ToolCall(TypedDict):
    id: str
    role: Literal["tool"]
    name: str
    args: dict[str, Any]
    content: str


typemap = {"str": "string", "int": "number", "float": "number", "bool": "boolean", "None": "null"}


logger = logging.getLogger(__name__)

AsyncCallable = Callable[[list[ToolCall]], Coroutine[None, None, None]]


def create_openai_tools(*fns: Callable[..., Any], ignore: list[str] | None = None):
    """
    Create OpenAI tool call schema from given functions

    :param list[str] ignore: ignored arguments from the schema, should be used together with kwargs of stream_toolcall function
    """

    if not ignore:
        ignore = []
    tools: list[ChatCompletionToolParam] = []
    for fn in fns:
        assert fn.__doc__ is not None
        [description, arguments] = fn.__doc__.strip().split("\n\n")

        props = {}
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

        tools.append(
            {
                "type": "function",
                "function": {
                    "name": fn.__name__,
                    "description": description,
                    "parameters": {"type": "object", "properties": props},
                },
            }
        )

    return tools


async def stream_toolcall(completion: Stream[ChatCompletionChunk], callback: AsyncCallable | None = None, **kwargs):
    """
    Stream tool calls from OpenAI

    :param callback: callback for when streaming is finished, useful if you want to access streamed response after streaming
    :param kwargs: extra keyword arguments required for calling the function
    """
    fn_calls: list[ToolCall] = []
    raw_args = ""
    response: ToolCall = {"id": "", "role": "tool", "name": "", "args": {}, "content": ""}
    tool_call_map: dict[str, int] = {}
    for chunk in completion:
        tool_calls = chunk.choices[0].delta.tool_calls
        if not tool_calls:
            continue
        for tool_call in tool_calls:
            logger.warning(tool_call)
            if not tool_call.function:
                continue
            if tool_call.id:
                tool_call_map[tool_call.id] = len(fn_calls)
                response["id"] = tool_call.id
            if fn_name := tool_call.function.name:
                if response["name"] and raw_args:
                    response["args"] = json.loads(raw_args)
                    fn_calls.append(response.copy())
                    response = {"id": "", "role": "tool", "name": "", "args": {}, "content": ""}
                response["name"] = fn_name
                response["args"] = {}
                yield json.dumps(fn_calls)
            if tool_call.function.arguments:
                raw_args += tool_call.function.arguments
            yield json.dumps(fn_calls)
    if response["name"] and raw_args:
        response["args"] = json.loads(raw_args)
        fn_calls.append(response.copy())
    logger.warning(fn_calls)
    for call in fn_calls:
        response_idx = tool_call_map[call["id"]]
        fn = tool_registry.get(call["name"])
        if not fn:
            raise Exception(
                f"OpenAI tool {call['name']} not found, Check if you have registered the tools in tools/registry.py"
            )
        logger.warning(call)
        result = fn(**call["args"], **kwargs)
        if isinstance(result, AsyncGenerator):
            async for chunk in result:
                if type(chunk) == str:
                    fn_calls[response_idx]["content"] += chunk
                yield json.dumps(fn_calls)
            if callback:
                await callback(fn_calls)
        elif isinstance(result, Generator):
            for chunk in result:
                if type(chunk) == str:
                    fn_calls[response_idx]["content"] += chunk
                yield json.dumps(fn_calls)
            if callback:
                await callback(fn_calls)
        else:
            raise ValueError(f"Tool {call['name']} needs return generator for streaming")
