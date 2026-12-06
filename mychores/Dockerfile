# Build from the repo root: docker build -f mychores/Dockerfile .

ARG BUILD_FROM=ghcr.io/home-assistant/amd64-base:3.21

FROM ${BUILD_FROM} AS build
# python3, make and g++ only if better-sqlite3 has no prebuilt binary for this Node
RUN apk add --no-cache nodejs npm python3 make g++
WORKDIR /src
COPY app/package.json app/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY app/ ./
# Sub-path for reverse proxies, fixed at build time
ARG BASE_PATH=""
ENV NEXT_TELEMETRY_DISABLED=1 BASE_PATH=${BASE_PATH}
RUN npm run build \
 && rm -rf .next/standalone/node_modules/sharp .next/standalone/node_modules/@img

FROM ${BUILD_FROM}
RUN apk add --no-cache nodejs
WORKDIR /app
COPY --from=build /src/.next/standalone ./
COPY --from=build /src/.next/static ./.next/static
COPY --from=build /src/public ./public
COPY mychores/run.sh /run.sh
# in case of a CRLF checkout
RUN tr -d '\015' < /run.sh > /run.sh.lf && mv /run.sh.lf /run.sh && chmod a+x /run.sh

ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0 DATA_DIR=/data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD curl -fsS "http://127.0.0.1:${PORT:-3000}/api/health" > /dev/null || exit 1
CMD ["/run.sh"]

ARG BUILD_VERSION=dev
LABEL io.hass.type="addon" io.hass.version="${BUILD_VERSION}" \
      org.opencontainers.image.title="MyChores for Home Assistant"
