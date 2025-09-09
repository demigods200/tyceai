import asyncio
import json
import logging
import sys

logger = logging.getLogger()  # root
if not logger.handlers:  # dev runner often has none
    h = logging.StreamHandler(stream=sys.stdout)
    h.setFormatter(logging.Formatter("%(levelname)s %(message)s"))
    logger.addHandler(h)
logger.setLevel(logging.INFO)
logger.propagate = False


def handler(event, context):
    from app.services.knowledge_base_service import KnowledgeBaseService

    # 1) get first record (you said one doc per call)
    records = event.get("Records") or []
    if not records:
        return {"statusCode": 200, "body": "no-op"}

    rec = records[0]
    message_id = rec.get("messageId") or ""
    logger.info(f"processing message; msg={message_id}")

    # 2) parse body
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

    # 3) do the work
    kb_service = KnowledgeBaseService()
    try:
        asyncio.run(kb_service.ingest_document(doc_id, user_id))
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
