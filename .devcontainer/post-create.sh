#!/usr/bin/env bash
# Devcontainer / Codespaces first boot.

set -euo pipefail

cd /workspaces/wafi-react

if ! command -v pnpm >/dev/null 2>&1; then
  if command -v corepack >/dev/null 2>&1; then
    sudo corepack enable
    corepack prepare pnpm@9.0.0 --activate || sudo npm install -g pnpm@9
  else
    sudo npm install -g pnpm@9
  fi
fi

pnpm install --frozen-lockfile
pnpm bootstrap --yes --db-url postgresql://wafi:wafi@db:5432/wafi --no-docker --no-install
