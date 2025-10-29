import logging
from contextlib import asynccontextmanager

import sentry_sdk
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sentry_sdk.integrations.fastapi import FastApiIntegration

from app.api.routes import ai, chat, credit, document, google, hello, kb_document, logfire_proxy, prompt, stripe, user
from app.config import settings
from app.scheduler import scheduler
from app.services.file_extraction_service import FileExtraction

# logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)

_ = sentry_sdk.init(
    dsn=settings.SENTRY_DSN,
    environment=settings.ENVIRONMENT,
    # Add data like request headers and IP for users, if applicable;
    # see https://docs.sentry.io/platforms/python/data-management/data-collected/ for more info
    send_default_pii=True,
    # Set traces_sample_rate to 1.0 to capture 100%
    # of transactions for tracing.
    traces_sample_rate=1.0,
    # To collect profiles for all profile sessions,
    # set `profile_session_sample_rate` to 1.0.
    profile_session_sample_rate=1.0,
    # Profiles will be automatically collected while
    # there is an active span.
    profile_lifecycle="trace",
    _experiments={"enable_logs": True},
    integrations=[
        FastApiIntegration(
            transaction_style="endpoint",
            failed_request_status_codes={*range(400, 500), *range(500, 600)},  # TODO: remove 4xx codes later
        ),
    ],
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Application startup...")

    try:
        app.state.file_extraction = FileExtraction()
        logger.info("FileExtraction service initialized successfully.")
    except Exception as e:
        logger.error("Failed to initialize FileExtraction service during startup: %s", e)
        app.state.file_extraction = None

    scheduler.start()
    yield
    logger.info("Application shutdown...")
    scheduler.shutdown()


docs_url = "/docs" if settings.ENVIRONMENT == "local" else None
redoc_url = "/redoc" if settings.ENVIRONMENT == "local" else None
app = FastAPI(
    title="Tyce API", debug=settings.DEBUG, version="0.1.0", lifespan=lifespan, docs_url=docs_url, redoc_url=redoc_url
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],  # for filename when file downloads
)

app.include_router(user.router)
app.include_router(hello.router)
app.include_router(chat.router)
app.include_router(document.router)
app.include_router(kb_document.router)
app.include_router(ai.router)
app.include_router(google.router)
app.include_router(credit.router)
app.include_router(stripe.router)
app.include_router(logfire_proxy.router)
app.include_router(prompt.router)
