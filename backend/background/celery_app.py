from logging import basicConfig
from typing import Literal

import logfire
from celery import Celery
from celery.signals import after_setup_logger

from app.config import Settings

settings = Settings()


def build_redis_url(db: Literal[0, 1]):
    if settings.REDIS_PASSWORD:
        return f"redis://:{settings.REDIS_PASSWORD}@{settings.REDIS_HOST}:{settings.REDIS_PORT}/{db}"
    else:
        return f"redis://{settings.REDIS_HOST}:{settings.REDIS_PORT}/{db}"


celery_app = Celery(
    "tyce_worker",
    broker=settings.CELERY_BROKER_URL or build_redis_url(0),
    backend=settings.CELERY_RESULT_BACKEND or build_redis_url(1),
)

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
    worker_pool_restarts=True,
    # Queue settings
    task_routes={
        "background.tasks.document_ingestion": {"queue": "document_ingestion"},
    },
    task_default_queue="default",
    task_default_exchange="default",
    task_default_exchange_type="direct",
    task_default_routing_key="default",
)

celery_app.autodiscover_tasks(["background.tasks"])


@after_setup_logger.connect
def setup_logfire(logger, *args, **kwargs):
    logger.info("Setting up Logfire for Celery workers")
    _ = logfire.configure(
        send_to_logfire="if-token-present",
        service_name="celery-worker",
        code_source=logfire.CodeSource(
            repository="https://github.com/TyceIO/tyce",
            revision="main",
            root_path="/backend",
        ),
    )

    logfire.install_auto_tracing(modules=["app", "background"], min_duration=0.1, check_imported_modules="ignore")

    log_level = "INFO" if settings.ENVIRONMENT == "local" else "WARN"
    logger.setLevel(log_level)

    basicConfig(handlers=[logfire.LogfireLoggingHandler()], level=log_level)

    logfire.instrument_celery()
