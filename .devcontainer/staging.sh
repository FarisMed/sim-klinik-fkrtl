#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$root"
[[ "${CODESPACES:-}" == true && -n "${CODESPACE_NAME:-}" && -n "${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN:-}" ]] ||
  { printf '%s\n' 'Staging ini menggunakan port privat GitHub Codespaces.' >&2; exit 1; }
if [[ ! "$CODESPACE_NAME" =~ ^[a-z0-9-]+$ || ! "$GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN" =~ ^[a-z0-9.-]+$ ]]; then
  printf '%s\n' 'Nama atau domain Codespaces tidak valid.' >&2
  exit 1
fi

umask 077
state="$(git rev-parse --absolute-git-dir)/sim-klinik-staging"
mkdir -p "$state"
credentials="$state/credentials"
staging_url="https://${CODESPACE_NAME}-3000.${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN}"

generate_secret() {
  node -e 'process.stdout.write(require("node:crypto").randomBytes(32).toString("hex"))'
}

create_credentials() {
  if [[ ! -f "$credentials" ]]; then
    local staged
    staged="$(mktemp "$state/credentials.XXXXXX")"
    {
      printf '%s\n' 'admin-staging@example.invalid'
      generate_secret
      printf '\n'
      generate_secret
      printf '\n'
    } > "$staged"
    mv "$staged" "$credentials"
  fi
}

build() {
  (cd apps/api && npm ci && npm run prisma:generate && npm run build)
  (cd apps/web && npm ci && NEXT_PUBLIC_API_URL=/api/v1 NEXT_TELEMETRY_DISABLED=1 npm run build)
}

serve() {
  exec 8>"$state/server.lock"
  flock -n 8 || return 0
  create_credentials
  mapfile -t saved < "$credentials"

  export DATABASE_URL='postgresql://sim_klinik:sim-klinik-internal-demo-db@database:5432/sim_klinik_staging?schema=public'
  export BPJS_BRIDGE_MODE=SANDBOX_MOCK SATUSEHAT_ENVIRONMENT=OFF INTEGRATION_WORKER_ENABLED=false
  export JWT_SECRET="${saved[2]}" NODE_ENV=production API_PORT=4400 CORS_ALLOWED_ORIGINS="$staging_url"
  export TRUSTED_PROXY_CIDRS='' NEXT_TELEMETRY_DISABLED=1
  local account_present
  (
    cd apps/api
    npm run prisma:migrate:deploy
    account_present="$(node - "${saved[0]}" <<'NODE'
const { PrismaClient } = require('@prisma/client');
const db = new PrismaClient();
db.coreUser.findUnique({ where: { username: process.argv[2] }, select: { id: true } })
  .then((row) => process.stdout.write(row ? 'yes' : 'no'))
  .catch(() => { process.exitCode = 1; })
  .finally(() => db.$disconnect());
NODE
)"
    if [[ "$account_present" == no ]]; then
      ADMIN_EMAIL="${saved[0]}" ADMIN_PASSWORD="${saved[1]}" npm run prisma:seed
    fi
  )

  api_pid= web_pid= edge_pid=
  trap 'for pid in "$api_pid" "$web_pid" "$edge_pid"; do if [[ -n "$pid" ]]; then kill "$pid" 2>/dev/null || true; fi; done' EXIT
  trap 'exit 0' TERM INT
  (cd apps/api && exec node dist/src/main.js) &
  api_pid=$!
  (cd apps/web && exec node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3300) &
  web_pid=$!
  node .devcontainer/staging-proxy.mjs &
  edge_pid=$!
  node --input-type=module <<'NODE'
import { setTimeout as delay } from 'node:timers/promises';
const urls = ['/', '/api/v1/core/health'];
for (let tries = 0; tries < 60; tries++) {
  try {
    const responses = await Promise.all(urls.map(path =>
      fetch('http://127.0.0.1:3000' + path, { signal: AbortSignal.timeout(1500) })));
    if (responses.every(response => response.ok)) process.exit(0);
  } catch {}
  await delay(500);
}
throw new Error('Web/API staging belum siap.');
NODE
  printf 'SIM Klinik staging siap: %s\n' "$staging_url"
  wait -n "$api_pid" "$web_pid" "$edge_pid"
}

case "${1:-}" in
  build) build ;;
  start)
    nohup bash "$root/.devcontainer/staging.sh" serve > "$state/server.log" 2>&1 < /dev/null &
    printf 'Staging sedang dimulai. Alamat: %s\n' "$staging_url"
    ;;
  serve) serve ;;
  access)
    if [[ ! -s "$credentials" ]]; then
      printf '%s\n' 'Staging belum selesai menginisialisasi akun admin.' >&2
      exit 1
    fi
    mapfile -t saved < "$credentials"
    printf 'URL: %s\nUsername: %s\nPassword: %s\n' "$staging_url" "${saved[0]}" "${saved[1]}"
    ;;
  *) printf '%s\n' 'Gunakan build, start, atau access.' >&2; exit 1 ;;
esac
