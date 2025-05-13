#!/bin/bash

cd /app
uv run python -m pytest "$@"  # "$@" is used to pass any argument to the pytest command like -v, -m, -k, etc.
