import asyncio
import json
import logging
from typing import TypedDict

import logfire
from aws_lambda_typing.context import Context
from aws_lambda_typing.events import SQSEvent
from aws_lambda_typing.events.sqs import SQSMessage

from app.config import settings
from app.utils.clients import create_retrying_client
from app.utils.constants import INGESTION_MODEL_REQUEST_CONCURRENCY_LIMIT


class ItemFailure(TypedDict):
    itemIdentifier: str


class SQSReturnType(TypedDict):
    batchItemFailures: list[ItemFailure]


_ = logfire.configure(
    send_to_logfire="if-token-present",
    service_name="ingestion_worker",
    sampling=(
        logfire.SamplingOptions.level_or_duration(
            level_threshold="warning",
            duration_threshold=120.0,  # Only keep if a job takes longer than 2 minutes
            background_rate=0.1,
        )
        if settings.ENVIRONMENT != "local"
        else None
    ),
    code_source=logfire.CodeSource(
        repository="https://github.com/TyceIO/tyce",
        revision="main",
        root_path="/backend",
    ),
)

logfire.instrument_httpx(capture_all=True)
logfire.install_auto_tracing(modules=["app"], min_duration=0.1, check_imported_modules="ignore")
logger = logging.getLogger()
logger.addHandler(logfire.LogfireLoggingHandler())
logger.setLevel(logging.INFO)


async def process_batch(records: list[SQSMessage]) -> list[ItemFailure]:
    """
    Process all records in a single event loop to avoid semaphore binding issues.

    Returns:
        List of failed message IDs for retry
    """
    from app.services.ingestion_service import IngestionService

    failures: list[ItemFailure] = []
    semaphore = asyncio.Semaphore(INGESTION_MODEL_REQUEST_CONCURRENCY_LIMIT)
    async with create_retrying_client() as http_client:
        svc = IngestionService(semaphore, http_client=http_client)
        for rec in records:
            message_id = rec.get("messageId") or ""
            logger.info("processing message", extra={"message_id": message_id})

            try:
                body = json.loads(rec.get("body") or "{}")
                doc_id = body.get("document_id")
                user_id = body.get("user_id")
                if not doc_id or not user_id:
                    raise ValueError("missing document_id or user_id")
            except Exception:
                logger.warning("invalid JSON body", extra={"message_id": message_id})
                continue

            try:
                await svc.ingest_document(doc_id, user_id)
                logger.info(
                    "ingestion completed",
                    extra={"document_id": doc_id, "message_id": message_id},
                )
            except Exception as exc:
                # treat 404 as non-retryable
                if getattr(exc, "status_code", None) == 404:
                    logger.warning(
                        "not-found",
                        extra={"document_id": doc_id, "message_id": message_id},
                    )
                    continue
                # everything else -> retry this message only
                logger.exception(
                    "ingestion failed; will retry",
                    extra={"document_id": doc_id, "message_id": message_id},
                )
                failures.append({"itemIdentifier": message_id})

    return failures


def handler(event: SQSEvent, _context: Context) -> SQSReturnType:
    records = event.get("Records") or []
    if not records:
        return {"batchItemFailures": []}

    failures = asyncio.run(process_batch(records))

    return {"batchItemFailures": failures}


logfire.instrument_aws_lambda(handler)
