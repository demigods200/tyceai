FROM python:3.12-slim-bookworm
COPY --from=ghcr.io/astral-sh/uv:0.5.26 /uv /uvx /bin/

LABEL maintainer="anuar@tyce.ai"
LABEL version="0.1.0"

WORKDIR /app

# Install poppler-utils which is required by pdf2image package
# build-essential and pkg-config are just essential packages for installing other packages
RUN apt-get update && apt-get install -y --no-install-recommends build-essential pkg-config poppler-utils

COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev

COPY . .

# This port should match the port in the Cloud provider
ENV PORT=8000
EXPOSE $PORT

# Note: we use single worker/process uvicorn server, scaling is done on the orchestration layer in App Platform
# Note: the max timeout is 100 seconds on App Platform due to Cloudflare's 100s timeout limit
CMD ["uv", "run", "uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000", "--timeout-keep-alive", "100"]
