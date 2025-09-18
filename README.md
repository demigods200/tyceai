# Tyce - Sell More, Win More

## Prerequisite:

- Docker (which should come with Docker Compose). If you are on Mac, consider installing Orbstack instead of Docker Desktop.

## Getting Started
First follow READMEs in each child folders and this README.md

1. Install pre-commit package `brew install pre-commit` and then install hooks in the repository `pre-commit install`
1. Install Cursor and modify .cursorrules file and any Cursor's settings.
1. Install relevant VSCode extensions from `.vscode/extensions.json`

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

To stop docker containers and delete named volumes, run with `-v` flag:
```bash
docker compose down -v
```

To run the ingestion service, use SST:
```bash
npx sst dev --stage=<your-name>
```
from inside the `backend` directory.

To listen to Stripe webhook events:
```bash
stripe listen --forward-to localhost:8000/stripe/webhook
```

E2E Testing:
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
```
