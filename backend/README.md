# Tyce Backend

This is the backend API for the Tyce project built with FastAPI.

## Prerequisites

- Python 3.12+
- Poetry (Python package manager)
- Docker and Docker Compose

## Installation
0. (ON MACOS ONLY!) install poppler for `pdf2image` package to run `sst dev` locally: `brew install poppler`
1. Install uv (if not already installed) by following the instructions [here](https://github.com/astral-sh/uv#installation).
2. Install sst `npm i sst`
3. Install the dependencies:
   `uv venv` (and activate the environment)
4. [Install Stripe CLI](https://docs.stripe.com/stripe-cli#install), login into Stripe and get a STRIPE_WEBHOOK_KEY for local development to put into `.env` file by running `stripe listen --forward-to localhost:8000/stripe/webhook`. You can test trigger events with `stripe trigger invoice.paid`.
5. Create a `.env` file by copying `.env.example` and filling in the values.

## Running locally

1. `poetry shell`
2. `poetry run uvicorn main:app --reload`

## Running with Docker

1. `docker build -t tyce-backend .`
2. `docker run -p 8000:8000 --env-file .env tyce-backend`

## Running ingestion with SST
1. Add AWS secrets to `.env`.
2. Run `npx sst dev --stage=<your-name>`.
3. Once the `.sst` dir has been made, you can specify the default stage in `.sst/stage`.
4. For deployment, change the .env values in backend to match the production values, and run `npx sst deploy --stage=<stage>`.
5. Run `npx sst refresh --stage=<stage>` to sync the stack with the cloud provider, in case another user has made changes to the stack.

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
