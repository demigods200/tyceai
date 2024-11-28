FROM python:3.12-slim

WORKDIR /app

RUN pip install poetry

COPY pyproject.toml poetry.lock ./

# No need to create virtual environment as we are using Docker for isolation already
RUN poetry config virtualenvs.create false

# Install dependencies
RUN poetry install --no-dev --no-interaction --no-ansi

COPY . .

# The port should be dynamic for cloud platforms
EXPOSE 8000

# Use $PORT environment variable
CMD ["sh", "-c", "poetry run uvicorn main:app --host=0.0.0.0 --port=${PORT:-8000}"]
