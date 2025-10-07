import httpx
from fastapi import APIRouter, Request
from fastapi.responses import Response

from app.config import settings

router = APIRouter(prefix="/logfire-proxy", tags=["logfire-proxy"], redirect_slashes=False)


@router.post("")
async def proxy_traces(request: Request):
    """
    Proxy endpoint for frontend traces to Logfire.
    It exists because we can't have LOGFIRE_TOKEN on frontend due to security reasons.
    """
    body = await request.body()
    headers = dict(request.headers)

    headers.pop("host", None)
    headers["Authorization"] = settings.LOGFIRE_TOKEN
    async with httpx.AsyncClient() as client:
        response = await client.post(
            "https://logfire-us.pydantic.dev/v1/traces",
            content=body,
            headers=headers,
            timeout=30.0,
        )

    return Response(
        content=response.content,
        status_code=response.status_code,
        headers=dict(response.headers),
    )
