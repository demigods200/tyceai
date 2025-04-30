FROM python:3.12-slim-bookworm
COPY --from=ghcr.io/astral-sh/uv:0.5.26 /uv /uvx /bin/

LABEL maintainer="anuar@tyce.io"
LABEL version="0.1.0"

WORKDIR /app

COPY pyproject.toml uv.lock ./

ENV UV_COMPILE_BYTECODE=1
ENV UV_LINK_MODE=copy

RUN --mount=type=cache,target=/root/.cache/uv \
    --mount=type=bind,source=uv.lock,target=uv.lock \
    --mount=type=bind,source=pyproject.toml,target=pyproject.toml \
    uv sync --frozen --no-install-project --no-dev

COPY . .

ENV PORT=8000
EXPOSE $PORT

RUN chmod +x /app/db/seed_db.py
RUN chmod +x /app/run_tests.sh

CMD uv run uvicorn main:app --host 0.0.0.0 --port 8000 --reload --log-level debug
