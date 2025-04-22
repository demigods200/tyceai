import asyncio

from apscheduler.executors.pool import ProcessPoolExecutor
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from pytz import utc

scheduler = AsyncIOScheduler(executors={"default": ProcessPoolExecutor()}, timezone=utc)
