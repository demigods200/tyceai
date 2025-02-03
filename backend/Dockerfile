FROM python:3.12-slim-bookworm
COPY --from=ghcr.io/astral-sh/uv:0.5.26 /uv /uvx /bin/

LABEL maintainer="anuar@tyce.io"
LABEL version="0.1.0"

WORKDIR /app

COPY pyproject.toml uv.lock ./
RUN uv sync --frozen

COPY . .

# The port should be dynamic for cloud platforms
ENV PORT=8000
EXPOSE $PORT

RUN chmod +x /app/db/seed_db.py

# CMD python /app/db/seed_db.py && uvicorn main:app --host 0.0.0.0 --port 8000
# CMD ["uv", "run", "uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
CMD ["sh", "-c", "uv run python /app/db/seed_db.py && uv run uvicorn main:app --host 0.0.0.0 --port 8000"]
