FROM python:3.12-slim-bookworm
COPY --from=ghcr.io/astral-sh/uv:0.5.26 /uv /uvx /bin/

LABEL maintainer="anuar@tyce.io"
LABEL version="0.1.0"

WORKDIR /app

COPY pyproject.toml uv.lock ./
RUN uv sync --frozen --no-dev

COPY . .

# This port should match the port in the Cloud provider
ENV PORT=8000
EXPOSE $PORT

CMD ["uv", "run", "uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
