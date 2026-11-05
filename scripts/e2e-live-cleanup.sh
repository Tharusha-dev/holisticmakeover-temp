#!/usr/bin/env bash
# Removes everything live e2e runs created (accounts on live-…@<server>.mailosaur.net, "LIVE" records).
# It does not restore settings: a normal run's teardown does that.
set -euo pipefail
cd "$(dirname "$0")/.."
pnpm exec playwright test -c playwright.live-cleanup.config.ts
