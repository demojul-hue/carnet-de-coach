#!/usr/bin/env bash
# Lance tout le circuit en local et joue le test de bout en bout :
#   faux Garmin + faux COROS (8790) → serveur réel sous wrangler dev (8787), qui sert aussi l'appli → Chromium.
# Usage : bash scripts/e2e/all.sh [dossier-captures]
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"; cd "$ROOT"
STATE="$(mktemp -d)"; LOGS="${E2E_LOGS:-$STATE}"; PIDS=()
# on arrête aussi les processus enfants (workerd, lancé par wrangler)
killtree() { local c; for c in $(pgrep -P "$1" || true); do killtree "$c"; done; kill "$1" 2>/dev/null || true; }
cleanup() { for p in "${PIDS[@]}"; do killtree "$p"; done; }
trap cleanup EXIT INT TERM

[ -f dist/app/index.html ] || node scripts/build.mjs
# carte hors ligne d'essai (Sart-Tilman, en 3 morceaux pour tester la reprise et l'assemblage)
node scripts/cartes/local.mjs app/test/fixtures/sart-tilman.pmtiles dist/app/cartes essai "Essai : Sart-Tilman" 5.555,50.565,5.605,50.592 1000000 > /dev/null
node scripts/e2e/mock-upstream.mjs 8790 > "$LOGS/mock.log" 2>&1 & PIDS+=($!)
(cd worker && exec npx wrangler dev --port 8787 --ip 127.0.0.1 --persist-to "$STATE/kv" \
  --var GARMIN_BASE_URL:http://127.0.0.1:8790/garmin --var COROS_MCP_BASE:http://127.0.0.1:8790/coros \
  --var WMT_BASE:http://127.0.0.1:8790/wmt --var NOMINATIM_URL:http://127.0.0.1:8790/nominatim --var ELEVATION_URL:http://127.0.0.1:8790/elevation --var BROUTER_URL:http://127.0.0.1:8790/brouter) > "$LOGS/worker.log" 2>&1 & PIDS+=($!)

for i in $(seq 1 60); do
  curl -sf -o /dev/null http://127.0.0.1:8790/_created && curl -s -o /dev/null http://127.0.0.1:8787/ping && curl -sf -o /dev/null http://127.0.0.1:8787/ && break
  [ "$i" = 60 ] && { echo "Les serveurs n’ont pas démarré :"; tail -20 "$LOGS"/*.log; exit 1; }
  sleep 1
done
node scripts/e2e/run.mjs "$@"
