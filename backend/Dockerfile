FROM python:3.12-slim

LABEL maintainer="anuar@tyce.io"
LABEL version="0.1.0"

WORKDIR /app

RUN pip install poetry==1.8.3

COPY pyproject.toml poetry.lock ./

# No need to create virtual environment as we are using Docker for isolation already
RUN poetry config virtualenvs.create false

# Install dependencies
RUN poetry install --no-interaction --no-ansi

COPY . .

# The port should be dynamic for cloud platforms
ENV PORT=8000
EXPOSE $PORT

RUN chmod +x /app/db/seed_db.py

RUN echo "Database seeding will ingest documents from S3 and may take a few minutes..."

CMD python /app/db/seed_db.py && uvicorn main:app --host 0.0.0.0 --port 8000 --reload
