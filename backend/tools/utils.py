from collections.abc import AsyncGenerator, Callable, Generator
import json
from typing import Any, TypedDict
from openai import Stream
from openai.types.chat import ChatCompletionChunk, ChatCompletionToolParam

from tools.registry import tool_registry


class ToolCall(TypedDict):
    name: str
    args: dict[str, Any]


typemap = {"str": "string", "int": "number", "float": "number", "bool": "boolean", "None": "null"}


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


async def stream_toolcall(completion: Stream[ChatCompletionChunk], **kwargs):
    """
    Stream tool calls from OpenAI

    :param kwargs: extra keyword arguments required for calling the function
    """
    fn_calls: list[ToolCall] = []
    fn = None
    args = ""
    for chunk in completion:
        tool_calls = chunk.choices[0].delta.tool_calls
        if not tool_calls:
            continue
        for tool_call in tool_calls:
            if not tool_call.function:
                continue
            if fn_name := tool_call.function.name:
                if fn and args:
                    fn_calls.append({"name": fn, "args": json.loads(args)})
                fn = fn_name
                args = ""
                yield fn_name + "\n"
            if tool_call.function.arguments:
                args += tool_call.function.arguments
            yield tool_call.function.arguments
    if fn and args:
        fn_calls.append({"name": fn, "args": json.loads(args)})
    for call in fn_calls:
        yield "\n"
        fn = tool_registry.get(call["name"])
        if not fn:
            raise Exception(
                f"OpenAI tool {call['name']} not found, Check if you have registered the tools in tools/registry.py"
            )
        result = fn(**call["args"], **kwargs)
        if isinstance(result, AsyncGenerator):
            async for chunk in result:
                yield chunk
        elif isinstance(result, Generator):
            for chunk in result:
                yield chunk
        else:
            raise ValueError(f"Tool {call['name']} needs return generator for streaming")
