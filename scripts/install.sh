#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
INSTALL_DIR="/opt/tsmusicbot"
SERVICE="tsmusicbot"
APP_USER="$(id -un)"
APP_GROUP="$(id -gn)"

if [[ "$(id -u)" == 0 ]]; then
  echo "请以具有 sudo 权限的普通用户运行安装脚本。" >&2
  exit 1
fi
command -v systemctl >/dev/null || { echo "需要 systemd。" >&2; exit 1; }
if [[ "$ROOT" == "$INSTALL_DIR" || "$ROOT" == "$INSTALL_DIR/"* ]]; then
  echo "请从 /opt/tsmusicbot 以外的源码目录运行安装脚本。" >&2
  exit 1
fi

# Build before stopping the running service.
bash "$ROOT/scripts/deploy.sh"
sudo apt-get install -y rsync
IFS= read -r NODE_BIN < "$ROOT/.runtime/node-path"
if [[ ! -x "$NODE_BIN" || "$NODE_BIN" == *$'\n'* || "$NODE_BIN" == *'"'* || "$NODE_BIN" == *'%'* ]]; then
  echo "Node.js 路径不可用于 systemd。" >&2
  exit 1
fi
if sudo systemctl is-active --quiet "$SERVICE"; then
  sudo systemctl stop "$SERVICE"
fi
sudo install -d -o "$APP_USER" -g "$APP_GROUP" "$INSTALL_DIR" "$INSTALL_DIR/data" "$INSTALL_DIR/web"
for dir in dist node_modules; do
  sudo install -d -o "$APP_USER" -g "$APP_GROUP" "$INSTALL_DIR/$dir"
  sudo rsync -a --delete "$ROOT/$dir/" "$INSTALL_DIR/$dir/"
done
sudo install -d -o "$APP_USER" -g "$APP_GROUP" "$INSTALL_DIR/web/dist"
sudo rsync -a --delete "$ROOT/web/dist/" "$INSTALL_DIR/web/dist/"
sudo install -m 644 "$ROOT/package.json" "$INSTALL_DIR/package.json"

sudo tee "/etc/systemd/system/$SERVICE.service" > /dev/null <<EOF
[Unit]
Description=TSMusicBot
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=$APP_USER
WorkingDirectory=$INSTALL_DIR
ExecStart="$NODE_BIN" $INSTALL_DIR/dist/index.js
Environment=NODE_ENV=production
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF
sudo systemctl daemon-reload
sudo systemctl enable --now "$SERVICE"
sudo systemctl status "$SERVICE" --no-pager
echo "安装目录 $INSTALL_DIR，默认控制台 http://localhost:3000"
