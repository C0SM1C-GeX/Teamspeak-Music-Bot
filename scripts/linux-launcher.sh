#!/usr/bin/env bash
set -euo pipefail
umask 077
version='@VERSION@'
digest='@PAYLOAD_SHA256@'
die() { echo "TSMusicBot: $*" >&2; exit 1; }

case "$*" in
  --version) echo "TSMusicBot v$version (Linux x64)"; exit 0 ;;
  --help) echo "bash TSMusicBot-linux-x64.run [--install-only | --install-service | --version]"; exit 0 ;;
  ''|--install-only|--install-service) ;;
  *) die "参数无效，请使用 --help 查看用法。" ;;
esac
[[ $(uname -sm) == 'Linux x86_64' ]] || die "此安装包仅支持 Linux x64。"
[[ $EUID != 0 ]] || die "请在可写目录中以普通用户运行，无需 sudo。"
for cmd in flock sha256sum tar gzip getconf; do
  command -v "$cmd" >/dev/null || die "缺少系统命令 $cmd"
done
libc=$(getconf GNU_LIBC_VERSION 2>/dev/null || true)
[[ $libc =~ ^glibc\ 2\.([0-9]+)$ && ${BASH_REMATCH[1]} -ge 35 ]] || die "需要 glibc 2.35 或更新版本。"

self=$(realpath -- "$0")
home="$(dirname -- "$self")/TSMusicBot"
app="$home/app"
mkdir -p -- "$home"
exec 9>"$home/.lock"
flock -n 9 || die "此目录的机器人正在运行或更新，请先停止它。"
echo "TSMusicBot v$version  |  配置与数据目录：$home"
marker="$app/.tsmusicbot-build"
build="$digest $libc"
[[ ! -e "$app" || ( -f "$marker" && ! -L "$app" ) ]] || die "拒绝覆盖非本程序创建的目录：$app"

if [[ ! -f "$marker" || $(cat "$marker") != "$build" || ! -x "$app/node" ||
      ! -x "$app/node_modules/ffmpeg-static/ffmpeg" || ! -f "$app/dist/index.js" || ! -f "$app/web/dist/index.html" ]]; then
  echo "正在校验并解压内置运行环境…"
  line=$(awk '/^__TSMUSICBOT_PAYLOAD__$/ {print NR+1; exit}' "$self")
  [[ -n "$line" ]] || die "找不到安装数据，请重新下载。"
  payload() { tail -n "+$line" -- "$self"; }
  [[ $(payload | sha256sum | cut -d' ' -f1) == "$digest" ]] || die "文件校验失败，请重新下载。"
  stage=$(mktemp -d "$home/.install-XXXXXXXX")
  cleanup() {
    if [[ -d "$stage/previous" && ! -e "$app" ]]; then
      mv -- "$stage/previous" "$app" || return 1
    fi
    rm -rf -- "$stage"
  }
  trap cleanup EXIT
  mkdir "$stage/new"
  tar -xzf - --no-same-owner -C "$stage/new" < <(payload)
  (
    cd "$stage/new"
    test -s dist/index.js && test -s web/dist/index.html || die "缺少前后端构建产物。"
    ./node_modules/ffmpeg-static/ffmpeg -version >/dev/null
    # Opus looks up a path containing the host's exact glibc minor version.
    ./node <<'NODE'
const fs = require('node:fs');
const path = require('node:path');
const target = require('@discordjs/node-pre-gyp').find(require.resolve('@discordjs/opus/package.json'));
fs.mkdirSync(path.dirname(target), {recursive: true});
fs.renameSync('opus.node', target);
const encoder = new (require('@discordjs/opus').OpusEncoder)(48000, 2);
encoder.encode(Buffer.alloc(3840));
require('better-sqlite3')(':memory:').close();
NODE
  )
  printf '%s\n' "$build" > "$stage/new/.tsmusicbot-build"
  if [[ -d "$app" ]]; then mv -- "$app" "$stage/previous"; fi
  mv -- "$stage/new" "$app"
  cleanup
  trap - EXIT
  echo "部署完成。"
fi

if [[ ${1:-} == --install-only ]]; then exit 0; fi
if [[ ${1:-} == --install-service ]]; then
  systemctl --user show-environment >/dev/null || die "需要可用的 systemd 用户会话。"
  [[ "$self" != *['"%$\']* && "$self" != *$'\n'* ]] || die "请将安装包移动到不含特殊字符的目录。"
  units="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user"
  unit="$units/tsmusicbot.service"
  mkdir -p "$units"
  [[ ! -e "$unit" || $(head -n 1 "$unit") == '# TSMusicBot portable' ]] || die "已有其他同名用户服务。"
  cat > "$unit" <<UNIT
# TSMusicBot portable
[Unit]
Description=TSMusicBot
[Service]
ExecStart=/usr/bin/bash "$self"
Restart=on-failure
RestartSec=5
[Install]
WantedBy=default.target
UNIT
  systemctl --user daemon-reload
  exec 9>&-
  systemctl --user enable --now tsmusicbot.service
  echo "已启用用户服务。查看日志：journalctl --user -u tsmusicbot -f"
  exit 0
fi

cd "$app"
export TSMUSICBOT_HOME="$home" TSMUSICBOT_LOCAL_ONLY=1 NODE_ENV=production
export PATH="$app/node_modules/ffmpeg-static:$PATH"
echo "默认控制台 http://127.0.0.1:3000  |  按 Ctrl+C 停止"
exec ./node dist/index.js
exit 1
