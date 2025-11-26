# Tyce - Sell More, Win More

## Prerequisite:

- Docker (which should come with Docker Compose). If you are on Mac, consider installing Orbstack instead of Docker Desktop.

## Getting Started
First follow this README.md and then the README.md in each child folders like `/backend`. Note some things in READMEs can be out of date.

1. Install pre-commit package `brew install pre-commit` and then install hooks in the repository `pre-commit install`
1. Install `git-lfs`: `brew install git-lfs` (and run `git lfs install --skip-repo` in the repo, --skip-repo to skip installing pre-push hook which conflicts with pre-commit existing hooks like `check-added-large-files`)
1. Install Cursor and modify .cursorrules file and any Cursor's settings.
1. Install relevant VSCode extensions from `.vscode/extensions.json`
1. Clone this repo with `git clone`
1. Upload onboarding documents into your local `s3/tyce-local` folder.


## Run Dev Server

Start the dev server (and build Dockerfiles):
```bash
docker compose up --build
```
If `Dockerfile`s are changed, you need to rebuild the images and restart the containers.

It will start:
- Vite Server on [http://localhost:3000](http://localhost:3000)
- FastAPI (Uvicorn) Server on [http://localhost:8000](http://localhost:8000)

After initial build you can also watch for changes:
```bash
docker compose watch
```

To stop docker containers and delete named volumes, run with `-v` flag, note this will delete the database and s3 data:
```bash
docker compose down -v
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
