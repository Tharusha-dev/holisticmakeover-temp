#!/usr/bin/env bash
# Runs the Playwright suite against the REAL Supabase project in .env.local: it creates real auth
# accounts (admin, vendors) on @e2e.eventvendors.test, real bookings, flash offers and Cloudflare
# image uploads, changes the discount settings for the run, then restores the settings and deletes
# everything it created. Emails are logged, not sent. While it runs, the e2e vendors and the
# "E2E Live Flash" offer are visible on the site.
#
#   scripts/e2e-remote.sh --headed            # watch it (add E2E_SLOWMO=300 to slow it down)
#   E2E_KEEP_DATA=1 scripts/e2e-remote.sh     # keep the test accounts and data to look at
set -euo pipefail
cd "$(dirname "$0")/.."
export E2E_ALLOW_WRITES=1
exec pnpm exec playwright test "$@"
