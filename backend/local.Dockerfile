FROM python:3.12-slim-bookworm
COPY --from=ghcr.io/astral-sh/uv:0.5.26 /uv /uvx /bin/

ENV UV_LINK_MODE copy

LABEL maintainer="anuar@tyce.io"
LABEL version="0.1.0"

WORKDIR /app

# Install poppler-utils which is required by pdf2image package
RUN apt-get update && apt-get install -y --no-install-recommends poppler-utils

COPY pyproject.toml uv.lock ./
RUN uv sync --frozen

COPY . .

ENV PORT=8000
EXPOSE $PORT

RUN chmod +x /app/db/seed_db.py
RUN chmod +x /app/run_tests.sh

CMD uv run uvicorn main:app --host 0.0.0.0 --port 8000 --reload --log-level debug
