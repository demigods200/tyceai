import asyncio
import logging
import time

import numpy as np
from litellm import embedding

from app.utils.constants import EMBEDDING_DIMENSION, INGESTION_MAX_CONCURRENCY, MAX_COHERE_BATCH_SIZE

logger = logging.getLogger(__name__)


def embed_with_retry(max_retries: int = 2, base_delay: float = 2.0, **embed_kwargs) -> list[np.ndarray]:
    """
    Helper method to call litellm embed API with retry logic.
    Args:
        max_retries: Maximum number of retry attempts
        base_delay: Base delay in seconds between retries (will be exponentially increased)
        **embed_kwargs: Arguments to pass to litellm.embedding()
    """
    last_exception = None

    for attempt in range(max_retries + 1):
        try:
            response = embedding(
                model="cohere/embed-v4.0",
                encoding_format="float",
                dimensions=EMBEDDING_DIMENSION,
                timeout=10,  # seconds
                **embed_kwargs,
            )
            return [np.array(item["embedding"]) for item in response["data"]]
        except Exception as e:
            last_exception = e

            if attempt < max_retries:
                # Calculate delay with exponential backoff
                delay = base_delay * (2**attempt)
                logger.warning(
                    f"LiteLLM embedding API failed (attempt {attempt + 1}/{max_retries + 1}): {e}. "
                    + f"Retrying in {delay} seconds..."
                )
                time.sleep(delay)
            else:
                logger.error(
                    f"LiteLLM embedding API failed after {max_retries + 1} attempts: {e}",
                    exc_info=True,
                )

    raise Exception(f"LiteLLM embedding API failed after {max_retries + 1} attempts. Last error: {last_exception}")


async def embed_with_batching(input: list[str], **kwargs) -> list[np.ndarray]:
    semaphore = asyncio.Semaphore(INGESTION_MAX_CONCURRENCY)

    async def embed_batch(batch: list[str]) -> list[np.ndarray]:
        try:
            async with semaphore:
                return embed_with_retry(input=batch, **kwargs)
        except Exception:
            raise

    n_batches = int(np.ceil(len(input) / MAX_COHERE_BATCH_SIZE))
    batches = [batch.tolist() for batch in np.array_split(input, n_batches)]
    tasks = [embed_batch(batch) for batch in batches]
    results = await asyncio.gather(*tasks)
    return [embedding for embeddings in results for embedding in embeddings]
