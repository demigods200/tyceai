from httpx import AsyncClient, HTTPStatusError
from pydantic_ai.retries import AsyncTenacityTransport, RetryConfig, wait_retry_after
from supabase import create_async_client
from tenacity import retry_if_exception_type, stop_after_attempt, wait_exponential

from app.config import settings


def create_retrying_client():
    """Create a client with smart retry handling for multiple error types."""

    def should_retry_status(response):
        """Raise exceptions for retryable HTTP status codes."""
        if response.status_code in (429, 502, 503, 504):
            response.raise_for_status()  # This will raise HTTPStatusError

    transport = AsyncTenacityTransport(
        config=RetryConfig(
            # Retry on HTTP errors and connection issues
            retry=retry_if_exception_type((HTTPStatusError, ConnectionError)),
            # Smart waiting: respects Retry-After headers, falls back to exponential backoff
            wait=wait_retry_after(fallback_strategy=wait_exponential(multiplier=1, max=60), max_wait=300),
            # Stop after 5 attempts
            stop=stop_after_attempt(5),
            # Re-raise the last exception if all retries fail
            reraise=True,
        ),
        validate_response=should_retry_status,
    )

    return AsyncClient(transport=transport)


_supabase_client = None


async def get_supabase_client():
    """Get or create the singleton Supabase async client, to reduce number of open connections to Supabase."""
    global _supabase_client
    if _supabase_client is None:
        _supabase_client = await create_async_client(settings.SUPABASE_URL, settings.SUPABASE_SECRET)
    return _supabase_client
