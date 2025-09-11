import hashlib
from logging import basicConfig

import logfire
from celery import Celery
from celery.signals import after_setup_logger
from kombu import Queue

from app.config import settings

celery_app = Celery(
    "tyce_worker",
    broker=settings.redis_url,
    backend=settings.redis_result_url,
    broker_transport_options=settings.broker_transport_options,
    result_backend_transport_options=settings.result_backend_transport_options,
)

USER_BUCKETS = 32


def _bucket(uid: str) -> int:
    return hashlib.blake2b(uid.encode(), digest_size=2).digest()[0] % USER_BUCKETS


def route_for_task(name, args, kwargs, options, task=None, **_):
    uid = kwargs.get("user_id")
    return {"queue": f"q.user.{_bucket(str(uid))}"}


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
    worker_concurrency=settings.CELERY_WORKER_CONCURRENCY,
    task_acks_late=True,
    task_reject_on_worker_lost=True,
    # Logging
    worker_hijack_root_logger=False,
    worker_pool_restarts=True,
    # Queue settings
    task_queues=[
        *[Queue(f"q.user.{i}") for i in range(USER_BUCKETS)],
    ],
    task_routes=(route_for_task,),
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

    # logfire.install_auto_tracing(modules=["app", "background"], min_duration=0.1, check_imported_modules="ignore")

    log_level = "INFO" if settings.ENVIRONMENT == "local" else "WARN"
    logger.setLevel(log_level)

    basicConfig(handlers=[logfire.LogfireLoggingHandler()], level=log_level)

    logfire.instrument_celery()
