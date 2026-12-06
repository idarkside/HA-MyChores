// Fake Home Assistant API for tests and local dev. Run alone with: node scripts/mock-ha.js (port 8123, token "dev")

const http = require("http");

// supervisor: also answer the Supervisor endpoints the add-on uses.
async function startMockHA({ token = "test-token", port = 0, host = "127.0.0.1", timeZone = "Europe/Paris", states = {}, lagMs = 0, supervisor = null } = {}) {
  const entities = new Map();
  const put = (id, state, attributes = {}) => {
    const now = new Date().toISOString();
    entities.set(id, { entity_id: id, state: String(state), attributes, last_changed: now, last_updated: now, context: { id: "mock" } });
  };
  for (const [id, v] of Object.entries(states)) {
    if (typeof v === "string") put(id, v, { friendly_name: id.split(".")[1].replace(/_/g, " ") });
    else put(id, v.state, v.attributes || {});
  }

  const calls = [];
  const events = [];
  const opts = { lagMs, failServices: false };

  const send = (res, status, body) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(body === undefined ? "" : JSON.stringify(body));
  };

  const server = http.createServer((req, res) => {
    let raw = "";
    req.on("data", c => (raw += c));
    req.on("end", () => {
      const url = new URL(req.url, "http://mock");
      let body = null;
      try { body = raw ? JSON.parse(raw) : null; } catch { return send(res, 400, { message: "Invalid JSON" }); }
      calls.push({ method: req.method, path: url.pathname, body });

      if (req.headers.authorization !== `Bearer ${token}`) return send(res, 401, { message: "Unauthorized" });
      let p = url.pathname;

      if (supervisor) {
        const ok = data => send(res, 200, { result: "ok", data });
        if (req.method === "GET" && p === "/services/mysql") return supervisor.mysql ? ok(supervisor.mysql) : send(res, 400, { result: "error", message: "Service not available" });
        if (req.method === "GET" && p === "/addons/self/options/config") return ok(supervisor.options || {});
        if (req.method === "GET" && p === "/addons/self/info") return ok({ name: "MyChores", slug: "mychores", version: "test", options: supervisor.options || {} });
        if (p.startsWith("/core/api/") || p === "/core/api") p = p.slice("/core".length);
        else if (!p.startsWith("/api/")) return send(res, 404, { result: "error", message: `Mock Supervisor: ${p} not implemented` });
      }

      if (req.method === "GET" && p === "/api/") return send(res, 200, { message: "API running." });
      if (req.method === "GET" && p === "/api/config") return send(res, 200, { time_zone: timeZone, location_name: "Mock Home", version: "2026.12.0", unit_system: {} });
      if (req.method === "GET" && p === "/api/states") return send(res, 200, [...entities.values()]);

      let m = p.match(/^\/api\/states\/([^/]+)$/);
      if (m) {
        const id = decodeURIComponent(m[1]);
        if (req.method === "GET") return entities.has(id) ? send(res, 200, entities.get(id)) : send(res, 404, { message: "Entity not found." });
        if (req.method === "POST") {
          if (!body || body.state === undefined) return send(res, 400, { message: "No state specified." });
          const existed = entities.has(id);
          put(id, body.state, body.attributes || {});
          return send(res, existed ? 200 : 201, entities.get(id));
        }
        if (req.method === "DELETE") return entities.delete(id) ? send(res, 200, { message: "Entity removed." }) : send(res, 404, { message: "Entity not found." });
      }

      m = p.match(/^\/api\/services\/([^/]+)\/([^/]+)$/);
      if (m && req.method === "POST") {
        if (opts.failServices) return send(res, 500, { message: "Service failed" });
        const [, domain, service] = m;
        const ids = [].concat(body?.entity_id || []);
        const changed = [];
        for (const id of ids) {
          const e = entities.get(id);
          if (!e) continue;
          if (domain !== "homeassistant" && !id.startsWith(`${domain}.`)) continue;
          let next = service === "turn_on" ? "on" : service === "turn_off" ? "off" : service === "toggle" ? (e.state === "on" ? "off" : "on") : null;
          if (domain === "vacuum") next = { start: "cleaning", return_to_base: "returning", stop: "idle", pause: "paused" }[service] ?? next;
          if (domain === "button" && service === "press") next = new Date().toISOString();
          if (!next) return send(res, 400, { message: `Unknown service ${domain}.${service}` });
          // A script with a vacuum attribute sends that vacuum out, like a room-cleaning script.
          if (domain === "script" && next === "on") {
            const v = e.attributes?.vacuum;
            if (v && entities.has(v)) put(v, "cleaning", entities.get(v).attributes);
            setTimeout(() => entities.has(id) && put(id, "off", entities.get(id).attributes), 1000);
          }
          const apply = () => put(id, next, e.attributes);
          if (opts.lagMs) setTimeout(apply, opts.lagMs); else apply();
          changed.push(entities.get(id));
        }
        return send(res, 200, changed);
      }

      m = p.match(/^\/api\/events\/([^/]+)$/);
      if (m && req.method === "POST") {
        events.push({ event_type: decodeURIComponent(m[1]), data: body || {} });
        return send(res, 200, { message: `Event ${m[1]} fired.` });
      }

      return send(res, 404, { message: "Not found" });
    });
  });

  await new Promise(r => server.listen(port, host, r));
  const url = `http://${host === "0.0.0.0" ? "127.0.0.1" : host}:${server.address().port}`;
  return {
    url,
    token,
    calls,
    events,
    options: opts,
    state: id => entities.get(id)?.state,
    entity: id => entities.get(id),
    set: (id, state, attributes) => put(id, state, attributes || entities.get(id)?.attributes || {}),
    remove: id => entities.delete(id),
    serviceCalls: () => calls.filter(c => c.path.startsWith("/api/services/")),
    close: () => new Promise(r => { server.close(r); server.closeAllConnections(); }),
  };
}

module.exports = { startMockHA };

if (require.main === module) {
  // MOCK_SUPERVISOR=1 also fakes the Supervisor (MOCK_MYSQL_*, MOCK_OPTIONS as JSON).
  const env = process.env;
  startMockHA({
    port: Number(env.PORT) || 8123,
    host: env.HOST || "127.0.0.1",
    token: env.MOCK_HA_TOKEN || "dev",
    supervisor: env.MOCK_SUPERVISOR === "1" ? {
      // leave MOCK_MYSQL_HOST unset to act as if MariaDB isn't installed
      mysql: env.MOCK_MYSQL_HOST ? { host: env.MOCK_MYSQL_HOST, port: Number(env.MOCK_MYSQL_PORT) || 3306, username: env.MOCK_MYSQL_USER, password: env.MOCK_MYSQL_PASSWORD } : null,
      options: JSON.parse(env.MOCK_OPTIONS || "{}"),
    } : null,
    states: {
      "switch.kid1_wifi": { state: "off", attributes: { friendly_name: "Kid 1 Wi-Fi" } },
      "switch.kid2_wifi": { state: "off", attributes: { friendly_name: "Kid 2 Wi-Fi" } },
      "input_boolean.guest_wifi": { state: "on", attributes: { friendly_name: "Guest Wi-Fi" } },
      "light.kitchen": { state: "off", attributes: { friendly_name: "Kitchen light" } },
      "sensor.temperature": { state: "21.5", attributes: { friendly_name: "Temperature" } },
      "vacuum.robot": { state: "docked", attributes: { friendly_name: "Robot vacuum" } },
      "script.clean_kid1_room": { state: "off", attributes: { friendly_name: "Clean Kid 1's room", vacuum: "vacuum.robot" } },
      "script.clean_kid2_room": { state: "off", attributes: { friendly_name: "Clean Kid 2's room", vacuum: "vacuum.robot" } },
      "button.vacuum_kitchen": { state: "unknown", attributes: { friendly_name: "Vacuum the kitchen" } },
    },
  }).then(ha => {
    console.log(`Mock Home Assistant${env.MOCK_SUPERVISOR === "1" ? " + Supervisor" : ""} on ${ha.url}`);
    // Log each request so a test run can see what the add-on asked for.
    setInterval(() => { while (ha.calls.length) { const c = ha.calls.shift(); console.log(`${c.method} ${c.path}${c.body ? " " + JSON.stringify(c.body) : ""}`); } }, 250);
  });
}
