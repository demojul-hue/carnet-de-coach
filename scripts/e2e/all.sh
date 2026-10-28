#!/usr/bin/env bash
# Lance tout le circuit en local et joue le test de bout en bout :
#   faux Garmin + faux COROS (8790) → serveur réel sous wrangler dev (8787) → appli installable (8080) → Chromium.
# Usage : bash scripts/e2e/all.sh [dossier-captures]
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"; cd "$ROOT"
STATE="$(mktemp -d)"; LOGS="${E2E_LOGS:-$STATE}"; PIDS=()
cleanup() { for p in "${PIDS[@]}"; do kill "$p" 2>/dev/null || true; done; }
trap cleanup EXIT

[ -f dist/app/index.html ] || node scripts/build.mjs
node scripts/e2e/mock-upstream.mjs 8790 > "$LOGS/mock.log" 2>&1 & PIDS+=($!)
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist/app > "$LOGS/http.log" 2>&1 & PIDS+=($!)
(cd worker && exec npx wrangler dev --port 8787 --ip 127.0.0.1 --persist-to "$STATE/kv" \
  --var APP_TOKEN:test-token-tres-long-0123456789 --var GARMIN_API_KEY:test-garmin-key \
  --var GARMIN_BASE_URL:http://127.0.0.1:8790/garmin --var COROS_MCP_BASE:http://127.0.0.1:8790/coros \
  --var ALLOWED_ORIGIN:http://127.0.0.1:8080) > "$LOGS/worker.log" 2>&1 & PIDS+=($!)

for i in $(seq 1 60); do
  curl -sf -o /dev/null http://127.0.0.1:8790/_created && curl -s -o /dev/null http://127.0.0.1:8787/ping && curl -sf -o /dev/null http://127.0.0.1:8080/ && break
  [ "$i" = 60 ] && { echo "Les serveurs n’ont pas démarré :"; tail -20 "$LOGS"/*.log; exit 1; }
  sleep 1
done
node scripts/e2e/run.mjs "$@"
