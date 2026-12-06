// Wi-Fi control methods: homeassistant, unifi or none (track only).
// Each driver has createRun, hasTarget, getState, setState and describe.
// getState returns { enabled: true | false | null, mixed?, reason?, detail? }.

const unifi = require("./unifi-wifi");
const ha = require("./homeassistant");

const METHODS = ["homeassistant", "unifi", "none"];

const none = {
  id: "none",
  label: "Track only (don't switch anything)",
  switches: false,
  createRun: () => ({}),
  hasTarget: async () => true,
  getState: async (_q, user) => ({ enabled: Number(user.Current_Internet_Status) === 1 }),
  setState: async () => {},
  describe: () => ({}),
};

const unifiDriver = {
  id: "unifi",
  label: "UniFi (direct)",
  switches: true,
  createRun() {
    let wlans = null;
    return { wlans: () => (wlans ||= unifi.getWlans().then(r => r.data)) };
  },
  hasTarget: async user => Boolean(user.unifi_wlan_id || user.unifi_wlan_name),
  async getState(query, user, run = this.createRun()) {
    if (!(await this.hasTarget(user))) return { enabled: null, reason: "no UniFi WLAN assigned" };
    let list;
    try {
      list = await run.wlans();
    } catch (e) {
      return { enabled: null, reason: e.message };
    }
    const { wlan, reason } = await unifi.resolveUserWlan(query, user, list);
    if (!wlan) return { enabled: null, reason };
    return { enabled: Boolean(wlan.enabled), detail: { wlan_id: wlan._id, wlan_name: wlan.name } };
  },
  async setState(query, user, enabled, run = this.createRun()) {
    const list = await run.wlans();
    const { wlan, reason } = await unifi.resolveUserWlan(query, user, list);
    if (!wlan) throw new Error(`UniFi WLAN for ${user.name} not found: ${reason}`);
    await unifi.setWlanEnabled(wlan._id, enabled);
  },
  describe: user => ({ wlan_id: user.unifi_wlan_id || null, wlan_name: user.unifi_wlan_name || null }),
};

// On when every entity is on, off when every entity is off, otherwise mixed.
const haDriver = {
  id: "homeassistant",
  label: "Home Assistant entities",
  switches: true,
  createRun({ cached = false } = {}) {
    let states = null, entities = null;
    return {
      states: () => (states ||= cached ? ha.getStatesCached() : ha.getStates()),
      entities: query => (entities ||= query("SELECT user_id, entity_id FROM UserEntities WHERE purpose = 'wifi'").then(([rows]) => {
        const map = {};
        for (const r of rows) (map[r.user_id] ||= []).push(r.entity_id);
        return map;
      })),
    };
  },
  async entitiesFor(query, user, run) {
    if (Array.isArray(user.ha_entities)) return user.ha_entities;
    return (await run.entities(query))[user.user_id] || [];
  },
  async hasTarget(user, query, run = this.createRun()) {
    return (await this.entitiesFor(query, user, run)).length > 0;
  },
  async getState(query, user, run = this.createRun()) {
    const ids = await this.entitiesFor(query, user, run);
    if (!ids.length) return { enabled: null, reason: "no Home Assistant entity assigned" };
    let states;
    try {
      states = await run.states();
    } catch (e) {
      return { enabled: null, reason: e.message };
    }
    const byId = new Map((states || []).map(s => [s.entity_id, s]));
    const entities = ids.map(id => {
      const st = byId.get(id);
      return { entity_id: id, name: st ? ha.nameOf(st) : id, state: st ? st.state : "missing" };
    });
    const bad = entities.find(e => e.state !== "on" && e.state !== "off");
    if (bad) return { enabled: null, reason: `${bad.name} is ${bad.state === "missing" ? "not in Home Assistant" : bad.state}`, detail: { entities } };
    const on = entities.filter(e => e.state === "on").length;
    return { enabled: on === entities.length, mixed: on > 0 && on < entities.length, detail: { entities } };
  },
  async setState(query, user, enabled, run = this.createRun()) {
    const ids = await this.entitiesFor(query, user, run);
    if (!ids.length) throw new Error(`No Home Assistant entity assigned to ${user.name}`);
    await ha.setEntities(ids, enabled);
  },
  describe: user => (Array.isArray(user.ha_entities) ? { entities: user.ha_entities } : {}),
};

const DRIVERS = { none, unifi: unifiDriver, homeassistant: haDriver };

function getDriver(method) {
  return DRIVERS[method] || none;
}

async function getControlMethod(query) {
  const [rows] = await query("SELECT String FROM SystemSettings WHERE name = 'InternetControlMethod' LIMIT 1");
  const m = rows[0]?.String;
  return METHODS.includes(m) ? m : "none";
}

/** Each method with whether it can be used right now (UniFi needs add-on options). */
function availableMethods() {
  return [
    { id: "homeassistant", label: haDriver.label, available: ha.isConfigured(), hint: ha.isConfigured() ? "Pick each child's entities in Family" : "Home Assistant's API isn't available" },
    { id: "unifi", label: unifiDriver.label, available: unifi.isConfigured(), hint: unifi.isConfigured() ? null : "Set unifi_host and unifi_api_key in the add-on options" },
    { id: "none", label: none.label, available: true },
  ];
}

module.exports = { METHODS, getDriver, getControlMethod, availableMethods };
