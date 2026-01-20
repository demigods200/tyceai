import json
import logging
from collections.abc import AsyncGenerator
from copy import deepcopy
from typing import Any, Literal

import sentry_sdk
from fastapi import HTTPException, Request

from app.utils.custom_jsonpatch import CustomJsonPatch

logger = logging.getLogger(__name__)


class Streamer:
    obj: dict[str, Any]
    request: Request

    def __init__(self, request: Request) -> None:
        self.request = request
        self.obj = {}

    async def stream_obj(self, obj: AsyncGenerator[list[dict[str, Any]], Any]) -> AsyncGenerator[str, None]:
        try:
            async for chunk in obj:
                if await self.request.is_disconnected():
                    return
                last_message_id = chunk[-1].get("id")
                if last_message_id != self.obj.get("id"):
                    self.obj = {}
                patch = CustomJsonPatch.from_diff(self.obj, chunk[-1])
                if not patch:
                    # skip streaming if there are no patches
                    continue
                yield f"id: {last_message_id}\n"
                yield "event: delta\n"
                yield f"data: {patch.to_string()}\n\n"
                self.obj = deepcopy(chunk[-1])
        except Exception as e:
            logger.error(e, exc_info=True)
            sentry_sdk.capture_exception(e)
            yield "event: error\n"
            if isinstance(e, HTTPException):
                error = {"status": e.status_code, "error": e.detail}
            else:
                error = {"status": -0, "error": str(e)}
            yield f"data: {json.dumps(error)}\n\n"
        finally:
            yield "event: close\n"
            yield "data: [DONE]\n\n"


def sse_event(
    *,
    event: Literal["delta", "close", "error"],
    id: str = "",
    data: Any = None,
):
    match event:
        case "close":
            data = "[DONE]"
        case "delta":
            if isinstance(data, dict):
                data = json.dumps(data)
        case "error":
            if isinstance(data, dict):
                data = json.dumps(data)
            elif isinstance(data, str):
                data = json.dumps({"message": data})

    return f"id: {id}\n" + f"event: {event}\n" + f"data: {data}\n\n"
