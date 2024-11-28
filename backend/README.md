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
4. Install pre-commit hooks
`poetry run pre-commit install`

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

## Deployment

1. Install Heroky CLI
`poetry export -f requirements.txt --output requirements.txt --without-hashes`

From root project folder: `git subtree push --prefix backend heroku main`
