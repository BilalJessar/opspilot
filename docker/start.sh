#!/bin/sh
set -eu

step() {
  label=$1
  shift
  printf '\n==> %s\n' "$label"
  "$@" || {
    status=$?
    printf 'ERROR: %s failed (exit %s). See the output above.\n' "$label" "$status" >&2
    exit "$status"
  }
}

if [ ! -e /checkout/.env ]; then
  step "Initialize .env from .env.example" cp .env.example /checkout/.env
fi
step "Typecheck" npm run typecheck
step "Tests" npm test
step "Sandbox investigation: support ticket and payment lookup (MockProvider)" npm run demo
printf '\nWhat to run next:\n  docker compose run --rm app npm run demo\n  docker compose run --rm app npm test\n'
