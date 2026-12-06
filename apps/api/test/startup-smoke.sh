#!/usr/bin/env bash
set -euo pipefail
pid=""
log="$(mktemp)"
cleanup() {
  if [[ -n "$pid" ]]; then kill -- "-$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true; fi
  rm -f "$log"
}
trap cleanup EXIT
probe() {
  for i in $(seq 1 60); do
    if [[ "$(curl -s -o /dev/null -w '%{http_code}' --max-time 2 http://127.0.0.1:4100/api/v1/__ci_probe || true)" == 404 ]]; then return 0; fi
    kill -0 "$pid" 2>/dev/null || break
    sleep 1
  done
  cat "$log"; return 1
}
stop() { kill -- "-$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true; pid=""; }
export API_PORT=4100
test -f dist/src/main.js
setsid npm start >"$log" 2>&1 & pid=$!
probe
stop
cat "$log"
echo "PASS: compiled API startup"
setsid npm run start:dev >"$log" 2>&1 & pid=$!
probe
touch src/main.ts
for i in $(seq 1 60); do
  if [[ "$(grep -c 'SIM Klinik API running' "$log" || true)" -ge 2 ]]; then break; fi
  sleep 1
done
test "$(grep -c 'SIM Klinik API running' "$log" || true)" -ge 2 || { cat "$log"; exit 1; }
probe
stop
cat "$log"
echo "PASS: development watch restart"
