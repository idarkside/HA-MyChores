// HA REST client. Uses SUPERVISOR_TOKEN in the add-on, otherwise HA_URL and HA_TOKEN.

const TIMEOUT_MS = 10_000;

// Groups are switched with the generic homeassistant.* services.
const SWITCHABLE_DOMAINS = ["switch", "input_boolean", "light", "fan", "group", "automation", "remote", "siren", "humidifier"];
const GENERIC_SERVICE_DOMAINS = ["group"];

function config() {
  if (process.env.SUPERVISOR_TOKEN) {
    return { base: (process.env.HA_URL || "http://supervisor/core").replace(/\/+$/, ""), token: process.env.SUPERVISOR_TOKEN, mode: "supervisor" };
  }
  const base = (process.env.HA_URL || "").trim().replace(/\/+$/, "").replace(/\/api$/, "");
  return { base, token: (process.env.HA_TOKEN || "").trim(), mode: "token" };
}

function isConfigured() {
  const { base, token } = config();
  return Boolean(base && token);
}

class HAError extends Error {
  constructor(message, status) {
    super(message);
    this.name = "HAError";
    this.status = status;
  }
}

async function request(method, path, body) {
  const { base, token } = config();
  if (!base || !token) throw new HAError("Home Assistant is not configured", 0);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let res;
  try {
    res = await fetch(`${base}/api${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", Accept: "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (e) {
    throw new HAError(e.name === "AbortError" ? "Home Assistant did not answer in time" : `Can't reach Home Assistant (${e.cause?.code || e.message})`, 0);
  } finally {
    clearTimeout(timer);
  }
  const text = await res.text();
  if (res.status === 401 || res.status === 403) throw new HAError("Home Assistant refused the token", res.status);
  if (res.status === 404) throw new HAError(`Not found in Home Assistant: ${path}`, 404);
  if (!res.ok) throw new HAError(`Home Assistant error ${res.status}: ${text.slice(0, 200)}`, res.status);
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    throw new HAError("Home Assistant returned something that isn't JSON", res.status);
  }
}

const getConfig = () => request("GET", "/config");
const getStates = () => request("GET", "/states");
const getState = entityId => request("GET", `/states/${encodeURIComponent(entityId)}`);
const callService = (domain, service, data = {}) => request("POST", `/services/${encodeURIComponent(domain)}/${encodeURIComponent(service)}`, data);
const setState = (entityId, state, attributes = {}) => request("POST", `/states/${encodeURIComponent(entityId)}`, { state: String(state), attributes });
const fireEvent = (eventType, data = {}) => request("POST", `/events/${encodeURIComponent(eventType)}`, data);
const removeState = entityId => request("DELETE", `/states/${encodeURIComponent(entityId)}`);

// Short cache for polling screens. The queue always reads live.
let statesCache = { at: 0, promise: null };
function getStatesCached(maxAgeMs = 2000) {
  if (statesCache.promise && Date.now() - statesCache.at < maxAgeMs) return statesCache.promise;
  const promise = getStates();
  statesCache = { at: Date.now(), promise };
  promise.catch(() => { if (statesCache.promise === promise) statesCache = { at: 0, promise: null }; });
  return promise;
}
const forgetStates = () => { statesCache = { at: 0, promise: null }; };

const domainOf = entityId => String(entityId).split(".")[0];
const isSwitchable = entityId => SWITCHABLE_DOMAINS.includes(domainOf(entityId));
const nameOf = s => s?.attributes?.friendly_name || s?.entity_id;

/** Entities in the given domains, sorted by name. Defaults to ones that switch on and off. */
async function listSwitchableEntities(domains = SWITCHABLE_DOMAINS) {
  const states = await getStatesCached(5000);
  return (Array.isArray(states) ? states : [])
    .filter(s => domains.includes(domainOf(s.entity_id)))
    .map(s => ({ entity_id: s.entity_id, name: nameOf(s), state: s.state, domain: domainOf(s.entity_id), icon: s.attributes?.icon || null }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Turn entities on or off, one service call per domain. */
async function setEntities(entityIds, on) {
  const byDomain = {};
  for (const id of entityIds) {
    if (!isSwitchable(id)) throw new HAError(`${id} can't be switched on and off`, 0);
    const d = GENERIC_SERVICE_DOMAINS.includes(domainOf(id)) ? "homeassistant" : domainOf(id);
    (byDomain[d] ||= []).push(id);
  }
  for (const [domain, ids] of Object.entries(byDomain)) {
    console.log(`Home Assistant: ${domain}.turn_${on ? "on" : "off"} ${ids.join(", ")}`);
    await callService(domain, on ? "turn_on" : "turn_off", { entity_id: ids });
  }
  forgetStates();
}

module.exports = {
  SWITCHABLE_DOMAINS, HAError, config, isConfigured,
  getConfig, getStates, getStatesCached, forgetStates, getState, callService, setState, removeState, fireEvent,
  listSwitchableEntities, setEntities, isSwitchable, domainOf, nameOf,
};
