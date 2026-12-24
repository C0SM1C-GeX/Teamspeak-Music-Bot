#!/usr/bin/env bash
set -euo pipefail

if [[ "${1:-}" == "--service" ]]; then
  sudo systemctl start tsmusicbot
  sudo systemctl status tsmusicbot --no-pager
  exit 0
fi

ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if [[ ! -f .runtime/node-path || ! -f dist/index.js || ! -f web/dist/index.html ]]; then
  echo "尚未完成部署，请先执行 bash scripts/deploy.sh。" >&2
  exit 1
fi
IFS= read -r NODE_BIN < .runtime/node-path
if [[ ! -x "$NODE_BIN" ]]; then
  echo "部署时的 Node.js 路径已失效，请重新执行部署脚本。" >&2
  exit 1
fi
export PATH="$(dirname -- "$NODE_BIN"):$PATH"
mkdir -p data
exec "$NODE_BIN" dist/index.js
