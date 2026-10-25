#!/usr/bin/env bash
# Runs the Playwright suite against a local Supabase (`supabase start`, which applies every
# migration) instead of the project in .env.local, so test users and data never touch it.
#
#   supabase start && scripts/e2e-local.sh            # all tests
#   scripts/e2e-local.sh --project=admin              # Playwright options pass through
#   SUPABASE_WORKDIR=/path/to/copy scripts/e2e-local.sh   # a stack started with --workdir
set -euo pipefail
cd "$(dirname "$0")/.."

status=$(supabase status -o env --workdir "${SUPABASE_WORKDIR:-.}" 2>/dev/null) || {
  echo "No local Supabase is running. Start one with: supabase start" >&2
  exit 1
}
get() { printf '%s\n' "$status" | sed -n "s/^$1=\"\{0,1\}\([^\"]*\)\"\{0,1\}$/\1/p"; }

export E2E_ALLOW_WRITES=1
export NEXT_PUBLIC_SUPABASE_URL="$(get API_URL)"
export NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="$(get PUBLISHABLE_KEY)"
export SUPABASE_SECRET_KEY="$(get SECRET_KEY)"
# images go to the local Storage bucket, and the admin notification fallback is off
export NEXT_PUBLIC_CF_IMAGES_HASH= CLOUDFLARE_ACCOUNT_ID= CLOUDFLARE_IMAGES_API_TOKEN= ADMIN_EMAIL=

exec pnpm exec playwright test "$@"
