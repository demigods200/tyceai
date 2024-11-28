import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from api.routes import hello
from api.routes import chat
from api.routes import upload
from api.routes import s3
from config import settings

DEBUG = os.getenv("DEBUG", "False").lower() in ("true", "1")

app = FastAPI(title="Tyce API", debug=DEBUG, version="0.1.0")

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
app.include_router(upload.router)
app.include_router(s3.router)
