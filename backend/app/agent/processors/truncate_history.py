from logging import getLogger

from pydantic_ai.messages import ModelMessage
from pydantic_ai.models import ModelRequestParameters

from app.agent.model import get_model, get_model_settings

logger = getLogger(__name__)


class ContextExceededError(Exception):
    """Raised when context exceeds the model's limit and cannot be truncated further."""

    pass


# Context limits per model (input limit - output reserve buffer)
MODEL_MAX_INPUT_TOKENS = {
    "claude-sonnet-4-5-20250929": 900_000,  # 1M - 100K buffer
    "claude-haiku-4-5-20251001": 188_000,  # 200K - 12K buffer
    "claude-opus-4-5-20251101": 188_000,  # 200K - 12K buffer
    "gpt-5.1-2025-11-13": 256_000,  # 272K - 16K buffer
    "gpt-4.1-2025-04-14": 900_000,  # 1M - 100K buffer
}

DEFAULT_MAX_INPUT_TOKENS = 188_000  # Conservative default


def create_truncate_history_processor(model_name: str):
    """Factory function to create a history processor that truncates messages to fit context window."""

    # OpenAI models don't have count_tokens() implemented in pydantic-ai yet, so skip truncation
    if model_name.startswith("openai:") or model_name.startswith("gpt-"):

        async def passthrough(messages: list[ModelMessage]) -> list[ModelMessage]:
            return messages

        return passthrough

    max_tokens = MODEL_MAX_INPUT_TOKENS.get(model_name, DEFAULT_MAX_INPUT_TOKENS)
    model = get_model(model_name)
    model_settings = get_model_settings(model_name)
    request_params = ModelRequestParameters()

    async def truncate_history(messages: list[ModelMessage]) -> list[ModelMessage]:
        """Truncate message history to fit within model's context window."""
        if not messages:
            return messages

        try:
            usage = await model.count_tokens(messages, model_settings, request_params)
            total_tokens = usage.input_tokens or 0
        except Exception as e:
            logger.error(f"Failed to count tokens for {model_name}: {e}")
            return messages  # Fail open - let the API handle it

        if total_tokens <= max_tokens:
            return messages  # No truncation needed

        logger.warning(f"Context exceeds limit for {model_name}: {total_tokens} > {max_tokens} tokens. Truncating...")

        # Check if even the last message alone exceeds the limit - if so, we can't truncate
        last_message = messages[-1:]
        try:
            last_usage = await model.count_tokens(last_message, model_settings, request_params)
            last_tokens = last_usage.input_tokens or 0
            if last_tokens > max_tokens:
                raise ContextExceededError(
                    f"Your message and attachments are too long exceeding the model's context limit. "
                    f"Please shorten your message or start a new chat."
                )
        except ContextExceededError:
            raise
        except Exception:
            pass  # If token counting fails, proceed with truncation and let the API handle it

        # Binary search to find how many messages to keep from the end
        # Always keep at least the last message (current user message)
        left, right = 1, len(messages)
        result_count = 1

        while left <= right:
            mid = (left + right) // 2
            # Take the last `mid` messages
            subset = messages[-mid:]
            try:
                subset_usage = await model.count_tokens(subset, model_settings, request_params)
                subset_tokens = subset_usage.input_tokens or 0
                if subset_tokens <= max_tokens:
                    result_count = mid
                    left = mid + 1  # Try to keep more
                else:
                    right = mid - 1  # Need to trim more
            except Exception:
                right = mid - 1  # On error, be conservative

        trimmed = messages[-result_count:]

        # Skip leading orphaned tool returns (their tool calls were truncated)
        while trimmed and trimmed[0].parts and trimmed[0].parts[0].part_kind == "tool-return":
            trimmed = trimmed[1:]

        removed_count = len(messages) - len(trimmed)

        if removed_count > 0:
            logger.warning(
                f"Truncated {removed_count} messages from history for {model_name}. "
                f"Original: ~{total_tokens} tokens, keeping {len(trimmed)} messages"
            )

        return trimmed

    return truncate_history
