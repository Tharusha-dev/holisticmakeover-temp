#!/usr/bin/env bash
# The LIVE end-to-end suite against the REAL Supabase project in .env.local, with real emails
# (Resend -> Mailosaur) and PayHere sandbox payments, in a visible browser.
#
#   scripts/e2e-live.sh                         # everything (about 30-40 minutes)
#   scripts/e2e-live.sh e2e-live/01-public.spec.ts   # Playwright arguments pass through
#   LIVE_KEEP_DATA=1 scripts/e2e-live.sh        # keep the test accounts and data afterwards
#   LIVE_CRON=1 scripts/e2e-live.sh             # also run the daily reminder job (acts on real vendors too)
#
# Needs in .env.local: Supabase keys, RESEND_API_KEY, MAILOSAUR_API_KEY, MAILOSAUR_SERVER_ID,
# PAYHERE_MERCHANT_ID and PAYHERE_MERCHANT_SECRET (sandbox, domain "localhost"), CRON_SECRET.
# Needs cloudflared on PATH (or CLOUDFLARED=/path/to/cloudflared): PayHere must reach the app.
set -euo pipefail
cd "$(dirname "$0")/.."

PORT="${LIVE_PORT:-3300}"
CF="${CLOUDFLARED:-cloudflared}"
command -v "$CF" >/dev/null || { echo "cloudflared not found. Install it or set CLOUDFLARED=/path/to/cloudflared" >&2; exit 1; }

log=$(mktemp)
"$CF" tunnel --no-autoupdate --url "http://localhost:$PORT" >"$log" 2>&1 &
tunnel_pid=$!
trap 'kill $tunnel_pid 2>/dev/null || true; rm -f "$log"' EXIT

for _ in $(seq 1 60); do
  url=$(grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' "$log" | head -1 || true)
  [ -n "$url" ] && break
  sleep 1
done
[ -n "${url:-}" ] || { echo "The tunnel did not start:" >&2; cat "$log" >&2; exit 1; }
echo "PayHere notifications: $url/api/payhere/notify"

export LIVE_TUNNEL_URL="$url" LIVE_ALLOW_WRITES=1 LIVE_PORT="$PORT"
status=0
pnpm exec playwright test -c playwright.live.config.ts "$@" || status=$?
# the document: screenshots, emails and results of this run
node e2e-live/report/build.ts || echo "Report not built (needs Node 22.18+)."
exit $status
