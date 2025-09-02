from logging import basicConfig

import logfire
from celery import Celery
from celery.signals import after_setup_logger

from app.config import Settings

settings = Settings()


# Build Redis/Valkey URLs for production
def build_redis_url(db=0):
    if settings.REDIS_PASSWORD:
        return f"redis://:{settings.REDIS_PASSWORD}@{settings.REDIS_HOST}:{settings.REDIS_PORT}/{db}"
    else:
        return f"redis://{settings.REDIS_HOST}:{settings.REDIS_PORT}/{db}"


# Configure Celery
celery_app = Celery(
    "tyce_worker",
    broker=settings.CELERY_BROKER_URL or build_redis_url(0),
    backend=settings.CELERY_RESULT_BACKEND or build_redis_url(1),
    include=["app.tasks.document_ingestion"],
)

# Celery configuration
celery_app.conf.update(
    # Serialization settings
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    # Time settings
    timezone="UTC",
    enable_utc=True,
    task_track_started=True,
    task_time_limit=60 * 60,  # 60 minutes
    task_soft_time_limit=55 * 60,  # 55 minutes
    # Performance settings
    worker_prefetch_multiplier=1,
    worker_max_tasks_per_child=1000,
    task_acks_late=True,
    task_reject_on_worker_lost=True,
    # Logging
    worker_hijack_root_logger=False,
    # Pool settings
    worker_pool="gevent",
    worker_concurrency=32,
    worker_pool_restarts=True,
    # Queue settings
    task_routes={
        "app.tasks.document_ingestion.ingest_document_task": {"queue": "document_ingestion"},
    },
    task_default_queue="default",
    task_default_exchange="default",
    task_default_exchange_type="direct",
    task_default_routing_key="default",
)

# Auto-discover tasks
celery_app.autodiscover_tasks()


@after_setup_logger.connect
def setup_logfire(logger, *args, **kwargs):
    logger.info("Setting up Logfire for Celery workers")
    # Configure logfire for Celery workers
    _ = logfire.configure(
        send_to_logfire="if-token-present",
        service_name="celery-worker",
        code_source=logfire.CodeSource(
            repository="https://github.com/TyceIO/tyce",
            revision="main",
            root_path="/backend",
        ),
    )

    logfire.install_auto_tracing(modules=["app"], min_duration=0.1, check_imported_modules="ignore")

    log_level = "INFO" if settings.ENVIRONMENT == "local" else "WARN"
    logger.setLevel(log_level)

    basicConfig(handlers=[logfire.LogfireLoggingHandler()], level=log_level)

    # Instrument Celery itself
    logfire.instrument_celery()
