#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")/.."
[[ $(uname -sm) == "Linux x86_64" ]] || { echo "请在 Linux x64 上打包。" >&2; exit 1; }

work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
app="$work/app"
mkdir -p "$app" bin

# Build from source into an empty directory. Never copy a working installation.
node node_modules/typescript/bin/tsc --outDir "$app/dist" --declaration false --declarationMap false --sourceMap false
find "$app/dist" -name '*.test.js' -delete
npm --prefix web run build -- --outDir "$app/web/dist"
cp package.json package-lock.json LICENSE "$app/"
npm ci --prefix "$app" --omit=dev --ignore-scripts --no-audit --no-fund --no-bin-links
modules="$app/node_modules"
node -e '
  for (const [name, version] of Object.entries({"@discordjs/opus":"0.10.0", "better-sqlite3":"12.8.0", "ffmpeg-static":"5.3.0"})) {
    if (require(process.argv[1]+"/"+name+"/package.json").version !== version)
      throw Error("Update pinned Linux binary for "+name);
  }
' "$modules"

download() {
  curl --fail --silent --show-error --location --retry 3 --proto '=https' "$1" -o "$work/$2"
  printf '%s  %s\n' "$3" "$work/$2" | sha256sum --check -
}

download https://nodejs.org/dist/v22.24.0/node-v22.24.0-linux-x64.tar.xz node.tar.xz \
  d97f6cf3dcda8aac8401ffc168b0e6b6debb387a10816752e40e4bc88de33fa2
tar -xJf "$work/node.tar.xz" -C "$work" node-v22.24.0-linux-x64/{bin/node,LICENSE}
cp "$work/node-v22.24.0-linux-x64/bin/node" "$app/node"
cp "$work/node-v22.24.0-linux-x64/LICENSE" "$app/LICENSE-node.txt"

download https://github.com/eugeneware/ffmpeg-static/releases/download/b6.1.1/ffmpeg-linux-x64.gz ffmpeg.gz \
  bfe8a8fc511530457b528c48d77b5737527b504a3797a9bc4866aeca69c2dffa
gzip -dc "$work/ffmpeg.gz" > "$modules/ffmpeg-static/ffmpeg"
chmod 755 "$modules/ffmpeg-static/ffmpeg"

download https://github.com/WiseLibs/better-sqlite3/releases/download/v12.8.0/better-sqlite3-v12.8.0-node-v127-linux-x64.tar.gz sqlite.tgz \
  d82e1498d84a9f9ca07b3bc0a6ff84415c4b1d3e90ada7af42cab2c5943695ff
tar -xzf "$work/sqlite.tgz" -C "$modules/better-sqlite3" build/Release/better_sqlite3.node

download https://github.com/discordjs/opus/releases/download/v0.10.0/opus-v0.10.0-node-v127-napi-v3-linux-x64-glibc-2.35.tar.gz opus.tgz \
  02c20b4bbcb20cbf46144755d63624dbd3c2bf67d4c8c3c8b877ea1f29030457
tar -xzf "$work/opus.tgz" -C "$app" --strip-components=1 node-v127-napi-v3-linux-x64-glibc-2.35/opus.node

tar -C "$app" -czf "$work/payload.tar.gz" .
digest=$(sha256sum "$work/payload.tar.gz" | cut -d' ' -f1)
version=$(node -p 'require("./package.json").version')
output=bin/TSMusicBot-linux-x64.run
sed -e "s/@PAYLOAD_SHA256@/$digest/" -e "s/@VERSION@/$version/" scripts/linux-launcher.sh > "$work/launcher"
# Keep a newline between Bash and the binary payload, even on checkouts without a trailing LF.
printf '\n__TSMUSICBOT_PAYLOAD__\n' >> "$work/launcher"
cat "$work/payload.tar.gz" >> "$work/launcher"
chmod 755 "$work/launcher"
mv "$work/launcher" "$output"
node scripts/copy-to-sandbox.mjs "$output"
sha256sum "$output"
