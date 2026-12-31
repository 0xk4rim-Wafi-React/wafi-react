#!/usr/bin/env bash
# Start the dev stack in the background when the container starts.

set -euo pipefail

cd /workspaces/wafi-react

if curl -fsS http://127.0.0.1:3000/healthz >/dev/null 2>&1; then
  exit 0
fi

nohup pnpm start --no-open > /tmp/wafi-start.log 2>&1 &
