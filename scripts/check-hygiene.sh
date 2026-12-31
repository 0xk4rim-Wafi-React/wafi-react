#!/usr/bin/env bash
# Repository hygiene: no em dash, no local absolute path, no .env tracked.
# Usage: pnpm check:hygiene

set -euo pipefail

cd "$(dirname "$0")/.."

status=0
em_dash=$(printf '\342\200\224')

if git grep -n "$em_dash"; then
  echo "Em dash found. Replace it with a hyphen."
  status=1
fi

if git log -1 --format=%B | grep -q "$em_dash"; then
  echo "Em dash found in the latest commit message."
  status=1
fi

if git grep -n '/home/[k]arim'; then
  echo "Local absolute path found."
  status=1
fi

if git ls-files | grep -Eq '(^|/)\.env$'; then
  echo "A .env file is tracked. Remove it from git."
  status=1
fi

if [ "$status" -eq 0 ]; then
  echo "Hygiene OK: no em dash, no local path, no tracked .env"
fi

exit "$status"
