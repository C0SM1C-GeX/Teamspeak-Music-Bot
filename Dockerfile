ARG PACKAGE_SOURCE=source

# Both build paths use the same installer and its native dependency checks.
FROM node:22-bookworm AS source
WORKDIR /build
COPY package.json package-lock.json ./
COPY web/package.json web/package-lock.json ./web/
RUN npm ci --ignore-scripts --no-audit --no-fund && npm --prefix web ci --no-audit --no-fund
COPY LICENSE tsconfig.json ./
COPY src/ ./src/
COPY web/ ./web/
COPY scripts/ ./scripts/
RUN npm run package:linux

FROM scratch AS prebuilt
COPY bin/TSMusicBot-linux-x64.run /build/bin/TSMusicBot-linux-x64.run

FROM ${PACKAGE_SOURCE} AS package

FROM ubuntu:24.04 AS base
RUN useradd --uid 10001 --create-home --home-dir /var/lib/tsmusicbot bot
USER bot

FROM base AS install
COPY --from=package --chown=bot:bot /build/bin/TSMusicBot-linux-x64.run /tmp/TSMusicBot.run
RUN bash /tmp/TSMusicBot.run --install-only

FROM base
WORKDIR /opt/tsmusicbot
COPY --from=install --chown=bot:bot /tmp/TSMusicBot/app/ ./
ENV NODE_ENV=production \
    TSMUSICBOT_HOME=/var/lib/tsmusicbot \
    TSMUSICBOT_API_LOCAL_ONLY=1 \
    PATH="/opt/tsmusicbot/node_modules/ffmpeg-static:/opt/tsmusicbot:${PATH}"
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD ["node", "-e", "fetch('http://127.0.0.1:3000/api/health').then(r=>r.json()).then(v=>process.exit(v.status==='ok'?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "dist/index.js"]
