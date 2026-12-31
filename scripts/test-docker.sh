#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")/.."

# Keep this disposable database separate from the deployed Compose project.
export TSMUSICBOT_PORT=0
project="tsmb-test-$(date +%s)-$$"
compose() { docker compose -f compose.yaml -p "$project" "$@"; }
cleanup() {
  if [[ $? != 0 ]]; then compose logs || true; fi
  compose down --volumes
}
trap cleanup EXIT

compose up --build -d --wait --wait-timeout 120
endpoint() {
  local address
  address=$(compose port tsmusicbot 3000)
  [[ $address == 127.0.0.1:* ]]
  base="http://$address"
}
endpoint
image=$(compose config --images)
health=$(curl -fsS "$base/api/health")
grep -Fq '"status":"ok"' <<< "$health"
grep -Fq "\"version\":\"${image#tsmusicbot:}\"" <<< "$health"
curl -fsS "$base/first-run" | grep -q '<title>TSMusicBot</title>'
curl -fsS "$base/api/session/needs-setup" | grep -q '"needsSetup":true'
compose exec -T tsmusicbot sh -ec '
  test "$(id -u)" != 0
  test -s "$TSMUSICBOT_HOME/config.json"
  test -s "$TSMUSICBOT_HOME/data/tsmusicbot.db"
  # 3001 and 3200 must listen only on 127.0.0.1 in the container.
  for port in 0BB9 0C80; do
    grep -q "0100007F:$port .* 0A " /proc/net/tcp
  done
  ffmpeg -version >/dev/null
'
password=$(head -c 8 /dev/urandom | od -An -tx1 | tr -d ' \n')
curl -fsS -H 'Content-Type: application/json' -H "Origin: $base" \
  -d "{\"username\":\"owner\",\"password\":\"$password\"}" \
  "$base/api/session/setup" | grep -q '"role":"admin"'

compose up --no-build --force-recreate -d --wait --wait-timeout 120
endpoint
curl -fsS "$base/api/session/needs-setup" | grep -q '"needsSetup":false'
echo 'Docker console, music APIs and persistent database passed.'
