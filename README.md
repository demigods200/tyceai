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
- NextJS Server on [http://localhost:3000](http://localhost:3000)
- FastAPI (Uvicorn) Server on [http://localhost:8000](http://localhost:8000)

After initial build you can also watch for changes:
```bash
docker compose watch
```

To stop docker containers and delete named volumes, run with `-v` flag:
```bash
docker compose down -v
```

To listen to Stripe webhook events:
```bash
stripe listen --forward-to localhost:8000/stripe/webhook
```

## Development Workflow

```mermaid
flowchart LR
    subgraph Local["Local"]
        style Local fill:#e6ffe6,stroke:#000
        L[Local Development]
        L_notes["`• Branch: developer_name/feature_name
        • URL: localhost:3000
        • Developer testing
        • Open PR to dev branch`"]
    end

    merge1["`developer merges with
    Merge Commit after
    PR approval`"]

    subgraph Dev["Dev"]
        style Dev fill:#e6f3ff,stroke:#000
        D[Development Environment]
        D_notes["`• Branch: dev
        • URL: dev.tyce.io
        • Automatic deployment
        • Team review & testing
        • Lylia's validation`"]
    end

    merge2["`Anuar merges
    with squash commit`"]

    subgraph Prod["Prod"]
        style Prod fill:#ffe6e6,stroke:#000
        P[Production Environment]
        P_notes["`• Branch: main
        • URL: app.tyce.io
        • Automatic deployment
        • Live environment`"]
    end

    L --> merge1 --> D --> merge2 --> P

    L --- L_notes
    D --- D_notes
    P --- P_notes

    style L_notes text-align:left
    style D_notes text-align:left
    style P_notes text-align:left
    style merge1 text-align:center
    style merge2 text-align:center
```
