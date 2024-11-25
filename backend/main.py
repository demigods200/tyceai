from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from api.routes import hello
from api.routes import chat


app = FastAPI(title="Tyce API", version="0.1.0")

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://tyce-h3iamv770-arthurs-projects-6990966c.vercel.app",
        "https://app.tyce.io",
        "http://localhost:3000",
        "https://tyce-backend-z5slp.ondigitalocean.app/"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(hello.router)
app.include_router(chat.router)
