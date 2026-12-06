// Optional direct UniFi control. UniFi uses self-signed certs, so TLS checks are off for this host.

const https = require("https");
const http = require("http");

const agent = new https.Agent({ rejectUnauthorized: false });

function config() {
  const host = (process.env.UNIFI_HOST || "").trim();
  const apiKey = (process.env.UNIFI_API_KEY || "").trim();
  const site = (process.env.UNIFI_SITE || "default").trim() || "default";
  return { host, apiKey, site };
}

function isConfigured() {
  const { host, apiKey } = config();
  return Boolean(host && apiKey);
}

function baseUrl() {
  const { host } = config();
  if (!host) throw new Error("UniFi is not configured (unifi_host)");
  return (/^https?:\/\//.test(host) ? host : `https://${host}`).replace(/\/+$/, "");
}

function request(method, url, body) {
  const { apiKey } = config();
  if (!apiKey) return Promise.reject(new Error("UniFi is not configured (unifi_api_key)"));
  const u = new URL(url);
  const lib = u.protocol === "http:" ? http : https;
  const payload = body === undefined ? null : JSON.stringify(body);
  return new Promise((resolve, reject) => {
    const req = lib.request(
      u,
      {
        method,
        agent: u.protocol === "https:" ? agent : undefined,
        timeout: 15000,
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          "X-API-Key": apiKey,
          ...(payload ? { "Content-Length": Buffer.byteLength(payload) } : {}),
        },
      },
      res => {
        let text = "";
        res.setEncoding("utf8");
        res.on("data", c => (text += c));
        res.on("end", () => resolve({ status: res.statusCode || 0, text }));
      }
    );
    req.on("timeout", () => req.destroy(new Error("UniFi request timed out")));
    req.on("error", reject);
    if (payload) req.write(payload);
    req.end();
  });
}

const wlanUrl = id =>
  `${baseUrl()}/proxy/network/api/s/${encodeURIComponent(config().site)}/rest/wlanconf${id ? `/${encodeURIComponent(id)}` : ""}`;

async function getWlans() {
  const url = wlanUrl();
  const { status, text } = await request("GET", url);
  if (status < 200 || status >= 300) throw new Error(`UniFi WLAN GET failed: HTTP ${status} ${text.slice(0, 300)}`);

  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(`UniFi WLAN GET returned invalid JSON: ${text.slice(0, 300)}`);
  }
  if (parsed?.meta?.rc && parsed.meta.rc !== "ok") {
    throw new Error(`UniFi WLAN GET returned rc=${parsed.meta.rc}: ${parsed.meta.msg || ""}`);
  }
  if (!Array.isArray(parsed?.data)) throw new Error("UniFi WLAN GET returned an unexpected shape (no data array)");
  return parsed;
}

// Short cache for polling screens. The queue always reads live.
let wlanCache = { at: 0, promise: null };

function getWlansCached(maxAgeMs = 5000) {
  if (wlanCache.promise && Date.now() - wlanCache.at < maxAgeMs) return wlanCache.promise;
  const promise = getWlans();
  wlanCache = { at: Date.now(), promise };
  promise.catch(() => {
    if (wlanCache.promise === promise) wlanCache = { at: 0, promise: null };
  });
  return promise;
}

async function setWlanEnabled(wlanId, enabled) {
  if (!wlanId) throw new Error("No UniFi WLAN ID supplied");
  console.log(`UniFi: WLAN ${wlanId} → ${enabled ? "enabled" : "disabled"}`);
  const { status, text } = await request("PUT", wlanUrl(wlanId), { enabled: Boolean(enabled) });
  if (status < 200 || status >= 300) throw new Error(`UniFi WLAN PUT failed: HTTP ${status} ${text.slice(0, 300)}`);
  wlanCache = { at: 0, promise: null };
}

const normaliseName = name => String(name ?? "").trim().toLowerCase();

// Match by saved id, then by name if only one WLAN has it, then old rows that stored a name as the id.
function resolveWlan(wlans, { id, name } = {}) {
  if (!Array.isArray(wlans)) return { wlan: null, reason: "no WLAN list from UniFi" };
  if (!id && !name) return { wlan: null, reason: "no UniFi WLAN assigned" };

  if (id) {
    const byId = wlans.find(w => w?._id === id);
    if (byId) return { wlan: byId, matchedBy: "id" };
  }

  for (const candidate of [name, id].filter(Boolean)) {
    const wanted = normaliseName(candidate);
    const matches = wlans.filter(w => normaliseName(w?.name) === wanted);
    if (matches.length === 1) return { wlan: matches[0], matchedBy: "name" };
    if (matches.length > 1) {
      return { wlan: null, reason: `${matches.length} UniFi WLANs are named "${candidate}"; rename one or reassign it in the admin page` };
    }
  }

  return { wlan: null, reason: `no UniFi WLAN has id ${id || "(none)"} or name "${name || "(none)"}"` };
}

// Also refreshes the saved id/name if they've changed.
async function resolveUserWlan(query, user, wlans) {
  const savedId = user.unifi_wlan_id || null;
  const savedName = user.unifi_wlan_name || null;
  const { wlan, matchedBy, reason } = resolveWlan(wlans, { id: savedId, name: savedName });
  if (!wlan) return { wlan: null, reason };

  if (wlan._id !== savedId || (wlan.name || null) !== savedName) {
    console.log(`${user.name}: updating saved UniFi WLAN (matched by ${matchedBy}) → ${wlan.name}/${wlan._id}`);
    await query("UPDATE Users SET unifi_wlan_id = ?, unifi_wlan_name = ? WHERE user_id = ?", [wlan._id, wlan.name || null, user.user_id]);
    user.unifi_wlan_id = wlan._id;
    user.unifi_wlan_name = wlan.name || null;
  }
  return { wlan };
}

module.exports = { isConfigured, getWlans, getWlansCached, setWlanEnabled, resolveWlan, resolveUserWlan };
