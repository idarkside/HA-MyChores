#!/usr/bin/with-contenv bashio
# shellcheck shell=bash
# Add-on: DB from the MariaDB add-on, settings from options. Plain Docker: env vars.
set -e

# Calls a Home Assistant service. Failures are ignored.
ha_service() {
  curl -fsS -m 10 -X POST -H "Authorization: Bearer ${SUPERVISOR_TOKEN}" \
    -H "Content-Type: application/json" -d "$2" \
    "http://supervisor/core/api/services/$1" > /dev/null 2>&1 || true
}

if [ -n "${SUPERVISOR_TOKEN:-}" ]; then
  if ! bashio::services.available "mysql"; then
    ha_service persistent_notification/create '{"notification_id":"mychores_mariadb","title":"MyChores needs MariaDB","message":"Install and start the [MariaDB add-on](/hassio/addon/core_mariadb/info), then start MyChores again."}'
    bashio::exit.nok "MyChores needs the MariaDB add-on. Install and start it, then start MyChores again."
  fi
  ha_service persistent_notification/dismiss '{"notification_id":"mychores_mariadb"}'
  MYSQL_HOST="$(bashio::services mysql host)"
  MYSQL_PORT="$(bashio::services mysql port)"
  MYSQL_USER="$(bashio::services mysql username)"
  MYSQL_PASSWORD="$(bashio::services mysql password)"
  export MYSQL_HOST MYSQL_PORT MYSQL_USER MYSQL_PASSWORD
  export MYSQL_DATABASE="${MYSQL_DATABASE:-mychores}"

  LOG_LEVEL="$(bashio::config 'log_level' 'info')"
  export LOG_LEVEL
  bashio::log.level "${LOG_LEVEL}"

  for option in external_url unifi_host unifi_api_key unifi_site; do
    if bashio::config.has_value "${option}"; then
      value="$(bashio::config "${option}")"
      export "${option^^}=${value}"
    fi
  done

  bashio::log.info "Database: ${MYSQL_USER}@${MYSQL_HOST}:${MYSQL_PORT}/${MYSQL_DATABASE} (MariaDB add-on)"
  bashio::log.info "Home Assistant: Supervisor API"
else
  echo "[MyChores] Not running under Home Assistant's Supervisor: using environment variables."
  if [ -z "${MYSQL_HOST:-}" ] || [ -z "${MYSQL_USER:-}" ]; then
    echo "[MyChores] Set MYSQL_HOST, MYSQL_USER, MYSQL_PASSWORD (and optionally MYSQL_PORT, MYSQL_DATABASE)." >&2
    exit 1
  fi
  if [ -z "${HA_URL:-}" ] || [ -z "${HA_TOKEN:-}" ]; then
    echo "[MyChores] HA_URL / HA_TOKEN not set: Home Assistant control is unavailable (UniFi or track-only still work)."
  fi
fi

export DATA_DIR="${DATA_DIR:-/data}" PORT="${PORT:-3000}" HOSTNAME=0.0.0.0 NODE_ENV=production
mkdir -p "${DATA_DIR}"
cd /app
exec node server.js
