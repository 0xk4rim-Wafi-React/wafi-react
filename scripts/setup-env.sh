#!/usr/bin/env bash
# Generate packages/api/.env with local development secrets.
# Usage: ./scripts/setup-env.sh

set -euo pipefail

cd "$(dirname "$0")/.."
target="packages/api/.env"

if [ -f "$target" ]; then
  echo "$target already exists, leaving it untouched"
  exit 0
fi

cp packages/api/.env.example "$target"

jwt=$(openssl rand -hex 32)
private_key=$(openssl rand -base64 48 | tr -d '\n')
public_key=$(openssl rand -base64 48 | tr -d '\n')
tmp=$(mktemp)

sed \
  -e "s|^JWT_SECRET=.*|JWT_SECRET=$jwt|" \
  -e "s|^SIGNING_PRIVATE_KEY=.*|SIGNING_PRIVATE_KEY=$private_key|" \
  -e "s|^SIGNING_PUBLIC_KEY=.*|SIGNING_PUBLIC_KEY=$public_key|" \
  "$target" > "$tmp"

mv "$tmp" "$target"
chmod 600 "$target"
echo "wrote $target"
