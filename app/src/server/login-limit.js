// Slows down password guessing. Kept in memory, so a restart clears it.
// A username is locked after 5 wrong passwords in 15 minutes, an address after 20,
// so one child mistyping can't lock out the rest of the family.

const WINDOW_MS = 15 * 60 * 1000;
const LIMITS = { user: 5, ip: 20 };

const failures = new Map();

function clientIp(req) {
  const fwd = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return fwd || req.socket?.remoteAddress || "unknown";
}

const keysFor = (req, username) => [
  ["user", `user:${String(username).trim().toLowerCase()}`],
  ["ip", `ip:${clientIp(req)}`],
];

function recent(key, now) {
  const list = (failures.get(key) || []).filter(t => now - t < WINDOW_MS);
  if (list.length) failures.set(key, list);
  else failures.delete(key);
  return list;
}

/** Milliseconds until another try is allowed, or 0. */
function waitFor(req, username, now = Date.now()) {
  let wait = 0;
  for (const [kind, key] of keysFor(req, username)) {
    const list = recent(key, now);
    if (list.length >= LIMITS[kind]) wait = Math.max(wait, list[list.length - LIMITS[kind]] + WINDOW_MS - now);
  }
  return wait;
}

function recordFailure(req, username, now = Date.now()) {
  if (failures.size > 10000) for (const key of [...failures.keys()]) recent(key, now);
  for (const [, key] of keysFor(req, username)) failures.set(key, [...recent(key, now), now]);
  console.warn(`Wrong password for "${String(username).slice(0, 64)}" from ${clientIp(req)}`);
}

function recordSuccess(req, username) {
  failures.delete(keysFor(req, username)[0][1]);
}

function reset() {
  failures.clear();
}

module.exports = { waitFor, recordFailure, recordSuccess, reset, clientIp, LIMITS, WINDOW_MS };
