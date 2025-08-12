import inspect
from functools import wraps

from pydantic_ai import Tool


def _bump_counter(tool: Tool, attr: str = "calls", **overrides) -> Tool:
    # get the underlying callable (covers common internal names)
    fn = getattr(tool, "fn", None) or getattr(tool, "function", None)
    if fn is None or not callable(fn):
        raise TypeError("Could not extract callable from Tool")

    @wraps(fn)
    async def wrapped(*args, **kwargs):
        ctx = kwargs.get("ctx") or (args[0] if args else None)
        if getattr(ctx, "deps", None) is not None:
            d = ctx.deps
            setattr(d, attr, getattr(d, attr, 0) + 1)
        res = fn(*args, **kwargs)
        return await res if inspect.isawaitable(res) else res

    # preserve original tool definition, allow explicit overrides
    params = {
        k: getattr(tool, k)
        for k in (
            "takes_ctx",
            "strict",
            "docstring_format",
            "require_parameter_descriptions",
            "name",
        )
        if hasattr(tool, k)
    }
    params.update(overrides)
    return Tool(wrapped, **params)
