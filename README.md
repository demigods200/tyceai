# Tyce - Sell More, Win More

## Prerequisite:

- Docker (which should come with Docker Compose)

## Getting Started
First follow READMEs in each child folders and this README.md

1. Install pre-commit package `brew install pre-commit` and then install hooks in the repository `pre-commit install`
1. Install Cursor and modify .cursorrules file and any Cursor's settings.
1. Install relevant VSCode extensions from `.vscode/extensions.json`

## Run Dev Server

```bash
docker compose watch
```

It will start:

- NextJS Server on [http://localhost:3000](http://localhost:3000)
- FastAPI (Uvicorn) Server on [http://localhost:8000](http://localhost:8000)

## List of file tree:

```bash
tree -L 3 -I "node_modules|public|__pycache__"
```
