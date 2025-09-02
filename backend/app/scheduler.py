import logging

import logfire
from apscheduler.executors.pool import ProcessPoolExecutor
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from pytz import utc

from app.utils import constants


def worker_init():
    _ = logfire.configure(
        send_to_logfire="if-token-present",
        service_name="apscheduler-worker",
        code_source=logfire.CodeSource(
            repository="https://github.com/TyceIO/tyce",
            revision="main",
            root_path="/backend",
        ),
    )
    logfire.install_auto_tracing(modules=["app"], min_duration=0.1, check_imported_modules="ignore")
    logging.basicConfig(handlers=[logfire.LogfireLoggingHandler()], level="INFO")


scheduler = AsyncIOScheduler(
    executors={
        "default": ProcessPoolExecutor(
            max_workers=constants.MAX_PROCESS_WORKERS,
            pool_kwargs={"initializer": worker_init},
        )
    },
    job_defaults={"misfire_grace_time": None, "coalesce": True},
    timezone=utc,
)
