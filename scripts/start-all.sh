#!/usr/bin/env bash
# Start the full HKG marketplace stack (Postgres + API + Web).
# Usage: bash scripts/start-all.sh
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

echo "==> Starting PostgreSQL..."
docker compose up -d
sleep 6

echo "==> Starting API (port 4000)..."
( cd apps/api && nohup npx tsx src/server.ts > /tmp/hkg_api.log 2>&1 & )

echo "==> Starting Web (port 3000)..."
( cd apps/web && nohup npx next start -p 3000 > /tmp/hkg_web.log 2>&1 & )

sleep 6
echo "==> Status:"
curl -s -o /dev/null -w "  web=%{http_code}\n" http://localhost:3000 || true
curl -s -o /dev/null -w "  api=%{http_code}\n" http://localhost:4000/api/health || true

# Make port 3000 public if gh is available (Codespaces)
if command -v gh >/dev/null 2>&1 && [ -n "${CODESPACE_NAME:-}" ]; then
  gh codespace ports visibility 3000:public -c "$CODESPACE_NAME" >/dev/null 2>&1 || true
  echo "  port 3000 set to public"
fi

echo "==> Done. Open the port-3000 forwarded URL from the Codespaces PORTS tab."
echo "    Logs: /tmp/hkg_api.log  /tmp/hkg_web.log"