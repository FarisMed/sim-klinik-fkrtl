#!/usr/bin/env bash
set -euo pipefail

summary=apps/web/test-results/uat-summary.json
stage=network
record_failure() {
  local status=$?
  if ((status != 0)) && [[ ! -f $summary ]]; then
    mkdir -p "$(dirname "$summary")"
    printf '{"status":"failed","stage":"%s","tests":[]}\n' "$stage" > "$summary"
  fi
}
trap record_failure EXIT

compose=(docker compose -p simklinik-browser-uat -f docker-compose.browser-uat.yml)
container=$("${compose[@]}" ps -q postgres)
pid=$(docker inspect --format '{{.State.Pid}}' "$container")
network=$(docker inspect --format '{{range $name, $_ := .NetworkSettings.Networks}}{{$name}}{{end}}' "$container")
docker network disconnect "$network" "$container"
[[ $(sudo nsenter -t "$pid" -n ip -o link show | awk -F': ' '{print $2}') == lo ]]
[[ -z $(sudo nsenter -t "$pid" -n ip route show default) ]]
[[ -z $(sudo nsenter -t "$pid" -n ip -6 route show default) ]]

# UDP route lookup is local to the kernel. The reserved address is never contacted.
if sudo nsenter -t "$pid" -n ip route get 192.0.2.1 >/dev/null 2>&1; then
  echo 'Unexpected route in Browser UAT namespace' >&2
  exit 1
fi

run=(sudo --preserve-env=UAT_DATABASE_URL,HOME,PATH,CI nsenter -t "$pid" -n
  --setgid "$(id -g)" --setuid "$(id -u)" -- "$(command -v node)")
stage=safety-tests
"${run[@]}" --test apps/api/test/browser/safety.test.mjs
stage=database-provisioning
"${run[@]}" apps/api/test/browser/start.mjs --seed-only
stage=web-build
"${run[@]}" apps/web/test/browser/web.mjs build
stage=browser-tests
"${run[@]}" apps/web/node_modules/@playwright/test/cli.js test --config apps/web/playwright.config.mjs
