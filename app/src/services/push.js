// Web Push. VAPID keys come from secrets.js unless set in the environment.

const webpush = require("web-push");
const { load } = require("../server/secrets");

const TYPES = {
  // children
  wifi_on: { audience: "child", label: "Wi-Fi switched on" },
  sent_back: { audience: "child", label: "A chore was sent back" },
  period_start: { audience: "child", label: "Chores are open (morning, afternoon, evening)" },
  extra_time: { audience: "child", label: "Extra time given" },
  // parents
  to_check: { audience: "parent", label: "Chores ready to check" },
  job_failed: { audience: "parent", label: "A Wi-Fi change failed" },
  pc_failed: { audience: "parent", label: "A PC couldn't be locked" },
};

const WIFI_TYPES = ["wifi_on", "job_failed"];

function linkFor(path = "/") {
  const base = (process.env.EXTERNAL_URL || "").trim().replace(/\/+$/, "") || (process.env.NEXT_PUBLIC_BASE_PATH || "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

let configured = null;
function configure() {
  if (configured !== null) return configured;
  const { vapidPublicKey: pub, vapidPrivateKey: priv } = load();
  if (!pub || !priv) {
    console.warn("Push notifications disabled: no VAPID keys");
    configured = false;
    return false;
  }
  const external = (process.env.EXTERNAL_URL || "").trim();
  const subject = process.env.VAPID_SUBJECT || (/^https:\/\//.test(external) ? external : "mailto:mychores@example.invalid");
  webpush.setVapidDetails(subject, pub, priv);
  configured = true;
  return true;
}

const publicKey = () => load().vapidPublicKey || null;

// Kept for callers; the tables are part of the main schema.
async function ensureTables() {}

async function getPrefs(query, userId) {
  await ensureTables(query);
  const [rows] = await query("SELECT prefs FROM NotificationPrefs WHERE user_id = ?", [userId]);
  let saved = {};
  try { saved = rows[0] ? JSON.parse(rows[0].prefs) : {}; } catch { saved = {}; }
  const out = {};
  for (const t of Object.keys(TYPES)) out[t] = saved[t] !== false; // default on
  return out;
}

async function setPrefs(query, userId, prefs) {
  await ensureTables(query);
  const clean = {};
  for (const t of Object.keys(TYPES)) if (typeof prefs?.[t] === "boolean") clean[t] = prefs[t];
  const merged = { ...(await getPrefs(query, userId)), ...clean };
  await query(
    "INSERT INTO NotificationPrefs (user_id, prefs) VALUES (?, ?) ON CONFLICT (user_id) DO UPDATE SET prefs = excluded.prefs",
    [userId, JSON.stringify(merged)]
  );
  return merged;
}

async function saveSubscription(query, userId, sub, userAgent) {
  if (!sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth) throw new Error("Invalid subscription");
  await ensureTables(query);
  // One endpoint belongs to one user: re-subscribing on a shared tablet moves it.
  await query("DELETE FROM PushSubscriptions WHERE endpoint = ?", [sub.endpoint]);
  await query(
    "INSERT INTO PushSubscriptions (user_id, endpoint, p256dh, auth, user_agent) VALUES (?, ?, ?, ?, ?)",
    [userId, sub.endpoint, sub.keys.p256dh, sub.keys.auth, String(userAgent || "").slice(0, 255)]
  );
}

async function removeSubscription(query, endpoint) {
  await ensureTables(query);
  await query("DELETE FROM PushSubscriptions WHERE endpoint = ?", [endpoint]);
}

// payload: { title, body, url?, tag? }. Never throws.
async function notifyUser(query, userId, type, payload, { force = false } = {}) {
  try {
    if (!configure()) return 0;
    await ensureTables(query);
    if (!force && TYPES[type]) {
      const prefs = await getPrefs(query, userId);
      if (prefs[type] === false) return 0;
    }
    const [subs] = await query("SELECT endpoint, p256dh, auth FROM PushSubscriptions WHERE user_id = ?", [userId]);
    let sent = 0;
    const message = JSON.stringify({ title: payload.title, body: payload.body, url: linkFor(payload.url), tag: payload.tag || type });
    await Promise.all(subs.map(async s => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, message, { TTL: 60 * 60 * 6 });
        sent++;
      } catch (e) {
        // 404/410: the browser dropped this subscription (app removed, permission revoked)
        if (e?.statusCode === 404 || e?.statusCode === 410) await removeSubscription(query, s.endpoint).catch(() => {});
        else console.error(`Push to user ${userId} failed:`, e?.statusCode || e?.message);
      }
    }));
    return sent;
  } catch (error) {
    console.error(`Push notify (${type}) failed:`, error.message);
    return 0;
  }
}

/** Send to every parent/admin. */
async function notifyParents(query, type, payload) {
  try {
    const [admins] = await query("SELECT user_id FROM Users WHERE is_admin = 1");
    const counts = await Promise.all(admins.map(a => notifyUser(query, a.user_id, type, payload)));
    return counts.reduce((a, b) => a + b, 0);
  } catch (error) {
    console.error(`Push notify parents (${type}) failed:`, error.message);
    return 0;
  }
}

module.exports = { TYPES, WIFI_TYPES, publicKey, configure, ensureTables, getPrefs, setPrefs, saveSubscription, removeSubscription, notifyUser, notifyParents };
