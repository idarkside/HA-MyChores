// Timezone from HA's config. Retries every minute until HA answers, then checks hourly.

const ha = require("../services/homeassistant");
const { setTimeZone, timeZone } = require("./time");

const RETRY_MS = 60_000;
const REFRESH_MS = 60 * 60_000;

async function syncTimeZoneFromHA() {
  if (!ha.isConfigured()) return false;
  try {
    const cfg = await ha.getConfig();
    if (cfg?.time_zone && setTimeZone(cfg.time_zone)) return true;
    console.error(`Home Assistant gave an unusable timezone (${cfg?.time_zone}); using ${timeZone()}`);
  } catch (e) {
    console.error(`Couldn't read the timezone from Home Assistant (${e.message}); using ${timeZone()} for now`);
  }
  return false;
}

function startTimeZoneSync() {
  const g = globalThis;
  if (g.__mychoresTzSync) return g.__mychoresTzSync;
  g.__mychoresTzSync = (async function loop() {
    const ok = await syncTimeZoneFromHA();
    if (ha.isConfigured()) setTimeout(loop, ok ? REFRESH_MS : RETRY_MS).unref();
    return ok;
  })();
  return g.__mychoresTzSync;
}

module.exports = { syncTimeZoneFromHA, startTimeZoneSync };
