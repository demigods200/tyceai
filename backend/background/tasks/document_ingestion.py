import asyncio
import logging

from fastapi import HTTPException
from sqlalchemy import update

from app.db.models import IngestionStatus, KnowledgeBaseDocumentNew
from app.db.session import get_db_session
from background.celery_app import celery_app

logger = logging.getLogger(__name__)


@celery_app.task(bind=True, autoretry_for=(Exception,), retry_kwargs={"max_retries": 3, "countdown": 60})
def ingest_document_task(self, document_id: str, user_id: str):
    """
    Celery task for ingesting/re-ingesting a document.

    Args:
        document_id: The document ID to ingest
        user_id: The user ID who owns the document
    """
    try:
        self.update_state(state="PROGRESS", meta={"progress": 0, "status": "Starting ingestion"})

        from app.services.knowledge_base_service import KnowledgeBaseService

        knowledge_base_service = KnowledgeBaseService()
        asyncio.run(knowledge_base_service.ingest_document(document_id, user_id))

        logger.info(f"Celery task: Document {document_id} ingested successfully")
        return {"status": "SUCCESS", "document_id": document_id, "message": "Document ingested successfully"}

    except HTTPException as exc:
        if exc.status_code == 404:
            logger.warning(f"Celery task failed for document {document_id}: Document not found")
            return {"status": "WARNING", "document_id": document_id, "message": "Document not found"}

        logger.error(f"Celery task failed for document {document_id}: {exc}", exc_info=True)
        if self.request.retries >= self.max_retries:
            _mark_document_as_failed(document_id, f"{self.max_retries} retries")

        raise self.retry(exc=exc)

    except Exception as exc:
        logger.error(f"Celery task failed for document {document_id}: {exc}", exc_info=True)

        if self.request.retries >= self.max_retries:
            _mark_document_as_failed(document_id, f"{self.max_retries} retries")

        raise self.retry(exc=exc)


def _mark_document_as_failed(document_id: str, reason: str):
    """Helper function to mark document as failed with error handling."""
    try:
        asyncio.run(_update_document_status_to_failed(document_id))
        logger.error(f"Document {document_id} marked as failed after {reason}")
    except Exception as status_error:
        logger.error(f"Failed to update document status: {status_error}")


async def _update_document_status_to_failed(document_id: str):
    """Helper function to update document status to failed."""
    async with get_db_session() as session:
        await session.execute(
            update(KnowledgeBaseDocumentNew)
            .where(KnowledgeBaseDocumentNew.id == document_id)
            .values(ingestion_status=IngestionStatus.failed)
        )
