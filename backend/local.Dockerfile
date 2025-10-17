FROM python:3.12-slim-bookworm
COPY --from=ghcr.io/astral-sh/uv:0.5.26 /uv /uvx /bin/

LABEL maintainer="anuar@tyce.ai"
LABEL version="0.1.0"

WORKDIR /app

# Install poppler-utils which is required by pdf2image package
# jbig2dec is required by pypdf package for pdf image compression
RUN apt-get update && apt-get install -y --no-install-recommends poppler-utils jbig2dec

COPY pyproject.toml uv.lock README.md ./

# Enable bytecode compilation to improve startup time
ENV UV_COMPILE_BYTECODE=1

# Copy from the cache instead of linking since it's a mounted volume
ENV UV_LINK_MODE=copy

# Install the project's dependencies using the lockfile and settings
RUN --mount=type=cache,target=/root/.cache/uv \
    --mount=type=bind,source=uv.lock,target=uv.lock \
    --mount=type=bind,source=pyproject.toml,target=pyproject.toml \
    uv sync --frozen --no-install-project --no-dev

COPY . .

ENV PORT=8000
EXPOSE $PORT

RUN chmod +x /app/run_tests.sh

CMD uv run uvicorn main:app --host 0.0.0.0 --port 8000 --reload --reload-dir app/ --reload-delay 1 --log-level debug --timeout-keep-alive 30
