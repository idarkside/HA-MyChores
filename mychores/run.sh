#!/usr/bin/with-contenv bashio
# shellcheck shell=bash
# Add-on: settings from options. Plain Docker: env vars. The database is DATA_DIR/mychores.db.
set -e

if [ -n "${SUPERVISOR_TOKEN:-}" ]; then
  LOG_LEVEL="$(bashio::config 'log_level' 'info')"
  export LOG_LEVEL
  bashio::log.level "${LOG_LEVEL}"

  for option in external_url unifi_host unifi_api_key unifi_site; do
    if bashio::config.has_value "${option}"; then
      value="$(bashio::config "${option}")"
      export "${option^^}=${value}"
    fi
  done

  bashio::log.info "Home Assistant: Supervisor API"
else
  echo "[MyChores] Not running under Home Assistant's Supervisor: using environment variables."
  if [ -z "${HA_URL:-}" ] || [ -z "${HA_TOKEN:-}" ]; then
    echo "[MyChores] HA_URL / HA_TOKEN not set: Home Assistant control is unavailable (UniFi or track-only still work)."
  fi
fi

export DATA_DIR="${DATA_DIR:-/data}" PORT="${PORT:-3000}" HOSTNAME=0.0.0.0 NODE_ENV=production
mkdir -p "${DATA_DIR}"
echo "[MyChores] Database: ${DATA_DIR}/mychores.db"
cd /app
exec node server.js
