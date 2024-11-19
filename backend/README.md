# Tyce Backend

This is the backend API for the Tyce project built with FastAPI.

## Prerequisites

- Python 3.12+
- Poetry (Python package manager)

## Installation

1. Install Poetry (if not already installed), by following the instructions [here](https://python-poetry.org/docs/#installation).
2. Install the dependencies:  
`poetry install`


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


## Deployment

1. Install Heroky CLI
`poetry export -f requirements.txt --output requirements.txt --without-hashes`

From root project folder: `git subtree push --prefix backend heroku main`