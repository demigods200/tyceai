from contextlib import asynccontextmanager
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from api.routes import ai, chat, document, google, hello, knowledge_base_document, s3
from config import settings
from scheduler import scheduler

@asynccontextmanager
async def lifespan(app: FastAPI):
    scheduler.start()
    yield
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
