#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")/.."
work=$(mktemp -d)
pid=
cleanup() {
  if [[ -n "$pid" ]]; then kill "$pid" 2>/dev/null || true; wait "$pid" || true; fi
  rm -rf -- "$work"
}
trap cleanup EXIT

mkdir "$work/部署 测试"
run="$work/部署 测试/TSMusicBot-linux-x64.run"
cp bin/TSMusicBot-linux-x64.run "$run"
cd "$work"
home="$work/部署 测试/TSMusicBot"
marker="$home/app/.tsmusicbot-build"
export PATH=/usr/bin:/bin
bash "$run" --version
bash "$run" --install-only
for file in config.json data app/data app/config.json app/.env; do
  [[ ! -e "$home/$file" ]]
done
stamp=$(stat -c %y "$marker")
bash "$run" > bot.log 2>&1 &
pid=$!
for i in {1..60}; do
  if curl -fsS http://127.0.0.1:3000/api/health 2>/dev/null | grep -q '"status":"ok"'; then break; fi
  kill -0 "$pid" 2>/dev/null || break
  sleep 1
done
cat bot.log
kill -0 "$pid"
[[ $(readlink "/proc/$pid/exe") == "$home/app/node" ]]
[[ $(stat -c %y "$marker") == "$stamp" ]]
curl -fsS http://127.0.0.1:3000/api/session/needs-setup | grep -q '"needsSetup":true'
curl -fsS http://127.0.0.1:3000/first-run | grep -q '<title>TSMusicBot</title>'
for port in 3000 3001 3200; do
  ss -H -ltn "sport = :$port" | grep -F "127.0.0.1:$port"
done
if bash "$run" --install-only; then exit 1; fi
kill -TERM "$pid"
wait "$pid"
pid=
sha256sum "$home/config.json" "$home/data/tsmusicbot.db" > saved.sha256
echo prior-build > "$marker"
cp "$run" corrupt.run
printf 'damaged' >> corrupt.run
# Test corruption in the same directory as the existing installation.
mv corrupt.run "$(dirname "$run")/corrupt.run"
if bash "$(dirname "$run")/corrupt.run" --install-only; then exit 1; fi
grep -qx prior-build "$marker"
bash "$run" --install-only
[[ $(cat "$marker") != prior-build ]]
sha256sum -c saved.sha256
echo 'Linux deployment, local APIs, first run, lock, corruption and update tests passed.'
