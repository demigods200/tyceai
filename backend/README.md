# Tyce Backend

This is the backend API for the Tyce project built with FastAPI.

## Prerequisites

- Python 3.12+
- Poetry (Python package manager)
- Docker and Docker Compose

## Installation

1. Install Poetry (if not already installed), by following the instructions [here](https://python-poetry.org/docs/#installation).
2. Install the dependencies:
   `poetry install`
3. Create `.env` file by copying `.env.example` and filling in the values.

## Running locally

1. `poetry shell`
2. `poetry run uvicorn main:app --reload`

## Running with Docker

1. `docker build -t tyce-backend .`
2. `docker run -p 8000:8000 --env-file .env tyce-backend`

## Poetry Commands

#### Enter the Poetry shell

`poetry shell`

#### Run the server

`uvicorn main:app --reload`

#### Format code

`poetry run format`

#### Lint code

`poetry run lint`

#### Sort imports

`poetry run sort-imports`

#### Run pre-commit hooks

`poetry run pre-commit run --all-files`

## Ask to get added to the Postman Team Workspace

1. Install Postman Desktop app and maybe Postman CLI `newman`
2. Run Collection in Postman on a local server to verify endpoints are working

## Local tests (start docker compose first)

#### Run all tests

```bash
docker compose exec backend ./run_tests.sh
```

#### Run individual file test

```bash
docker compose exec backend ./run_tests.sh tests/test_document.py
```

#### Run individual test

```bash
docker compose exec backend ./run_tests.sh tests/test_document.py::test_document_import.py
```

## Database migration w/ Alembic

#### Create database migration (using alembic)

```bash
docker compose exec backend uv run alembic revision --autogenerate -m "<message>"
```

#### Run database migration (using alembic)

```bash
docker compose exec backend uv run alembic upgrade head
```

#### Run database migration (on dev/prod)
First, Update .env credentials to point at dev/prod db

```bash
cd backend
uv run alembic upgrade head
```

## Deployment

Deployed on Digital Ocean App Platform, branch is linked to the App Platform release.
