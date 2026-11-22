#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [ ! -x .venv/bin/python ]; then echo "First run: uv venv .venv && uv pip install --python .venv/bin/python -r backend/requirements-fastapi.txt"; exit 1; fi
if [ ! -d frontend/node_modules ]; then (cd frontend && npm ci); fi
.venv/bin/python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 &
api_pid=$!
cleanup() { kill "$api_pid" 2>/dev/null || true; }
trap cleanup EXIT INT TERM
cd frontend
npm run dev -- --port 3000
