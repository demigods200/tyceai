import asyncio
import json
import logging
import os

import logfire


def handler(event, context):
    _ = logfire.configure(
        send_to_logfire="if-token-present",
        service_name="ingestion_worker",
        code_source=logfire.CodeSource(
            repository="https://github.com/TyceIO/tyce",
            revision="main",
            root_path="/backend",
        ),
    )

    logfire.install_auto_tracing(modules=["app"], min_duration=0.1, check_imported_modules="ignore")
    logger = logging.getLogger()
    logger.addHandler(logfire.LogfireLoggingHandler())
    logger.setLevel(logging.INFO)

    logger.warning(f"PATH PRINTING: {os.environ['PATH']}")
    from app.services.ingestion_service import IngestionService

    records = event.get("Records") or []
    if not records:
        return {"statusCode": 200, "body": "no-op"}

    rec = records[0]
    message_id = rec.get("messageId") or ""
    logger.info(f"processing message; msg={message_id}")

    try:
        body = json.loads(rec.get("body") or "{}")
        doc_id = body.get("document_id")
        user_id = body.get("user_id")
    except Exception:
        logger.warning(f"invalid JSON body; msg={message_id}")
        return {"statusCode": 200, "body": "skipped-invalid"}

    if not doc_id or not user_id:
        logger.warning(f"missing fields; msg={message_id}")
        return {"statusCode": 200, "body": "skipped-missing-fields"}

    svc = IngestionService()
    try:
        asyncio.run(svc.ingest_document(doc_id, user_id))
        logger.info(f"ingestion completed; doc={doc_id} msg={message_id}")
        return {"statusCode": 200, "body": json.dumps({"message": "success"})}
    except Exception as exc:
        # treat 404 as non-retryable
        if getattr(exc, "status_code", None) == 404:
            logger.warning(f"not-found; doc={doc_id} msg={message_id}")
            return {"statusCode": 200, "body": "not-found"}
        # everything else -> retry this message only
        logger.exception(f"ingestion failed; will retry; doc={doc_id} msg={message_id}")
        return {"batchItemFailures": [{"itemIdentifier": message_id}]}
