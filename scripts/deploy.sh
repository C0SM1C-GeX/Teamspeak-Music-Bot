#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if [[ "$(id -u)" == 0 ]]; then
  echo "请以普通用户运行部署脚本，安装系统依赖时会调用 sudo。" >&2
  exit 1
fi
command -v apt-get >/dev/null || { echo "仅支持 Ubuntu/Debian 的 apt 环境。" >&2; exit 1; }
sudo apt-get update
sudo apt-get install -y git ca-certificates build-essential python3 pkg-config libopus-dev ffmpeg

node_supported() {
  node -e 'const [major, minor] = process.versions.node.split(".").map(Number); process.exit(major > 22 || (major === 22 && minor >= 12) ? 0 : 1)' 2>/dev/null
}

if ! command -v node >/dev/null || ! command -v npm >/dev/null || ! node_supported; then
  export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
  if [[ ! -s "$NVM_DIR/nvm.sh" ]]; then
    if [[ -e "$NVM_DIR" ]]; then
      echo "nvm 目录已存在但缺少 nvm.sh，请检查 $NVM_DIR。" >&2
      exit 1
    fi
    git clone --branch v0.40.3 --depth 1 https://github.com/nvm-sh/nvm.git "$NVM_DIR"
  fi
  # nvm is a shell function.
  set +u
  source "$NVM_DIR/nvm.sh"
  nvm install 22
  nvm use 22
  set -u
fi

echo "Node.js $(node --version), npm $(npm --version)"
npm ci
npm --prefix web ci
npm run build
node -e "require('better-sqlite3')(':memory:').close(); new (require('@discordjs/opus').OpusEncoder)(48000, 2)"

mkdir -p .runtime
command -v node > .runtime/node-path
echo "部署完成。启动命令为 bash scripts/start.sh"
