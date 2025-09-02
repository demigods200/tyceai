from apscheduler.executors.pool import ProcessPoolExecutor
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from pytz import utc

from app.utils import constants

scheduler = AsyncIOScheduler(
    executors={"default": ProcessPoolExecutor(max_workers=constants.MAX_PROCESS_WORKERS)},
    job_defaults={"misfire_grace_time": None, "coalesce": True},
    timezone=utc,
)
