from apscheduler.executors.pool import ThreadPoolExecutor
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from pytz import utc

from app.utils import constants

scheduler = AsyncIOScheduler(
    executors={"default": ThreadPoolExecutor(max_workers=constants.MAX_THREAD_WORKERS)}, timezone=utc
)
