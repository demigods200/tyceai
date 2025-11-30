# Tyce - Sell More, Win More

## Prerequisite:

- **Docker** (which should come with Docker Compose)
  - **Mac:** Consider installing [Orbstack](https://orbstack.dev/) instead of Docker Desktop for better performance
  - **Windows:** Install [Docker Desktop for Windows](https://www.docker.com/products/docker-desktop/)

## Getting Started

First follow this README.md and then the README.md in each child folders like `/backend`. Note some things in READMEs can be out of date.

### Setup Steps

**Mac/Linux:**

1. Install pre-commit: `brew install pre-commit`
2. Install git-lfs: `brew install git-lfs`

**Windows:**

1. Install pre-commit: `pip install pre-commit`
2. Install git-lfs: Download from [git-lfs.github.com](https://git-lfs.github.com/) or use `winget install git-lfs`

**All Platforms:**

1. Clone this repo: `git clone <repo-url>`
2. Configure Git line endings (Windows only): `git config core.autocrlf true`
3. Initialize git-lfs: `git lfs install --skip-repo` (--skip-repo to avoid conflicts with pre-commit hooks)
4. Install pre-commit hooks: `pre-commit install`
5. Install Cursor/VS Code and install recommended extensions from `.vscode/extensions.json`
6. Upload onboarding documents into your local `s3/tyce-local` folder (optional)

## Run Dev Server

**Mac/Linux:**

```bash
docker compose up --build
```

**Windows:**

```powershell
docker compose -f docker-compose.windows.yml up --build
```

> **Note for Windows users:** The main `docker-compose.yml` uses `network_mode: host` which only works on Linux. Windows users must use `docker-compose.windows.yml` which uses explicit port mappings.

If `Dockerfile`s are changed, you need to rebuild the images and restart the containers.

It will start:

- Vite Server on [http://localhost:3000](http://localhost:3000)
- FastAPI (Uvicorn) Server on [http://localhost:8000](http://localhost:8000)

## Initial Database Setup

**First time only**, you need to set up the database:

**Mac/Linux:**

```bash
# Install pgvector extension
docker compose exec db psql -U tyce_user -d tyce_db -c "CREATE EXTENSION IF NOT EXISTS vector;"

# Run migrations to create tables
docker compose exec backend uv run alembic upgrade head
```

**Windows:**

```powershell
# Install pgvector extension
docker compose -f docker-compose.windows.yml exec db psql -U tyce_user -d tyce_db -c "CREATE EXTENSION IF NOT EXISTS vector;"

# Run migrations to create tables
docker compose -f docker-compose.windows.yml exec backend uv run alembic upgrade head
```

### Watch for changes

**Mac/Linux:**

```bash
docker compose watch
```

**Windows:**

```powershell
docker compose -f docker-compose.windows.yml watch
```

### Stop services

To stop docker containers and delete named volumes (this will delete the database and s3 data):

**Mac/Linux:**

```bash
docker compose down -v
```

**Windows:**

```powershell
docker compose -f docker-compose.windows.yml down -v
```

To listen to Stripe webhook events:

```bash
stripe listen --forward-to localhost:8000/stripe/webhook
```

# Tests

We have 3 types of tests in the codebase (and of course QA testing done by humans):

- E2E tests with Playwright
- Backend API tests with Pytest
- Backend Unit tests with Pytest

## E2E Tests:

To install:
`npx playwright install`

To run:

```bash
cd frontend
npm test # to run tests in headless mode
npm test -- --project=chromium # to run tests only on chromium
npm test -- --headed # to run test with browser open
npm test -- --ui # to open playwright ui that lets you run individual tests
npm test -- --project=chromium --headed # to run test with chromium browser open
npm test --project=auth-setup --project=kb-setup # Run only kb setup
```

## Backend API Tests

- Prefer to use sync tests for most endpoints, async for specifically async behaviour like streaming or websockets.
