import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from api.routes import ai, chat, document, google, hello, knowledge_base_document, s3
from config import settings
from scheduler import scheduler
from services.file_extraction_service import FileExtraction
from utils.model_artifacts import download_model_artifacts

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Application startup...")
    download_successful = download_model_artifacts()
    if not download_successful:
        logger.warning(
            "Failed to download required model artifacts during startup. Will default to downloading models from HuggingFace."
        )

    try:
        logger.info("Initializing FileExtraction service...")
        app.state.file_extraction = FileExtraction()
        logger.info("FileExtraction service initialized successfully.")
    except Exception as e:
        logger.exception("Failed to initialize FileExtraction service during startup.", exc_info=e)
        app.state.file_extraction = None

    scheduler.start()
    yield
    logger.info("Application shutdown...")
    scheduler.shutdown()


DEBUG = os.getenv("DEBUG", "False").lower() in ("true", "1")

app = FastAPI(title="Tyce API", debug=DEBUG, version="0.1.0", lifespan=lifespan)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(hello.router)
app.include_router(chat.router)
app.include_router(document.router)
app.include_router(s3.router)
app.include_router(knowledge_base_document.router)
app.include_router(ai.router)
app.include_router(google.router)
