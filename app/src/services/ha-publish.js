// Publishes each child's progress and Wi-Fi state to HA as sensors, and fires chore events.
// HA forgets API-set states on restart, so they get republished every few minutes or when missing.

const ha = require("./homeassistant");
const time = require("../server/time");

const REFRESH_MS = 5 * 60_000;

function state() {
  const g = globalThis;
  return (g.__mychoresPublish ||= { sent: new Map(), idsByUser: new Map(), failing: false });
}

const slug = username => String(username || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "child";

/** The entity ids MyChores publishes for a child. */
function entityIdsFor(user) {
  const s = `mychores_${slug(user.username)}`;
  return { progress: `sensor.${s}_progress`, earned: `binary_sensor.${s}_wifi_earned` };
}

function reportFailure(e) {
  const st = state();
  if (!st.failing) console.error(`Couldn't publish to Home Assistant (${e.message}); will keep trying`);
  st.failing = true;
}

async function send(entityId, value, attributes) {
  const st = state();
  const body = JSON.stringify([value, attributes]);
  const last = st.sent.get(entityId);
  if (last && last.body === body && Date.now() - last.at < REFRESH_MS) return false;
  await ha.setState(entityId, value, attributes);
  st.sent.set(entityId, { body, at: Date.now() });
  if (st.failing) console.log("Publishing to Home Assistant again");
  st.failing = false;
  return true;
}

async function todaysProgress(query, userId) {
  const [rows] = await query(
    `SELECT uc.is_done, uc.is_confirmed FROM UserChores uc JOIN Chores c ON c.chore_id = uc.chore_id
     WHERE uc.user_id = ? AND uc.date_assigned = ?`,
    [userId, time.today()]
  );
  const total = rows.length;
  const done = rows.filter(r => Number(r.is_done)).length;
  const toCheck = rows.filter(r => Number(r.is_done) && !Number(r.is_confirmed)).length;
  return { total, done, to_check: toCheck, remaining: total - done, all_done: done === total };
}

// result is evaluateInternetStatus()'s { status, enabled }
async function publishUser(query, user, result) {
  if (!ha.isConfigured() || !user || Number(user.is_admin)) return false;
  const st = state();
  try {
    const ids = entityIdsFor(user);
    // Username changed: take the old entities away.
    const before = st.idsByUser.get(user.user_id);
    if (before && before.progress !== ids.progress) await removeEntities(before);
    st.idsByUser.set(user.user_id, ids);

    const p = await todaysProgress(query, user.user_id);
    const common = { child: user.name, username: user.username, user_id: user.user_id };
    const a = await send(ids.progress, p.total ? Math.round((p.done / p.total) * 100) : 100, {
      ...common, ...p, date: time.today(),
      unit_of_measurement: "%", icon: p.all_done ? "mdi:broom" : "mdi:clipboard-list-outline",
      friendly_name: `${user.name} chores`,
    });
    const b = await send(ids.earned, result?.enabled ? "on" : "off", {
      ...common, reason: result?.status || null,
      icon: result?.enabled ? "mdi:wifi-check" : "mdi:wifi-lock",
      friendly_name: `${user.name} Wi-Fi earned`,
    });
    return a || b;
  } catch (e) {
    reportFailure(e);
    return false;
  }
}

async function removeEntities(ids) {
  const st = state();
  for (const id of Object.values(ids)) {
    st.sent.delete(id);
    await ha.removeState(id).catch(e => { if (e.status !== 404) throw e; });
  }
}

/** Remove a child's sensors (account deleted). */
async function removeUser(user) {
  if (!ha.isConfigured() || !user) return;
  try {
    await removeEntities(entityIdsFor(user));
    state().idsByUser.delete(user.user_id);
  } catch (e) {
    reportFailure(e);
  }
}

// If HA restarted and lost our sensors, clear the cache so they're republished now.
async function checkPublished() {
  if (!ha.isConfigured()) return;
  const st = state();
  const first = st.sent.keys().next().value;
  if (!first) return;
  try {
    await ha.getState(first);
  } catch (e) {
    if (e.status === 404) {
      console.log("Home Assistant forgot MyChores' sensors (restarted?); republishing");
      st.sent.clear();
    }
  }
}

const EVENTS = { ticked: "mychores_chore_ticked", unticked: "mychores_chore_unticked", confirmed: "mychores_chore_confirmed", sent_back: "mychores_chore_sent_back" };

// kind: ticked | unticked | confirmed | sent_back
async function choreEvent(query, userChoreId, kind, by = null) {
  if (!ha.isConfigured() || !EVENTS[kind]) return false;
  try {
    const [rows] = await query(
      `SELECT uc.user_chore_id, uc.user_id, uc.date_assigned, uc.is_done, uc.is_confirmed, c.chore_id, c.chore_name, c.time_of_day, u.name, u.username
       FROM UserChores uc JOIN Chores c ON c.chore_id = uc.chore_id JOIN Users u ON u.user_id = uc.user_id
       WHERE uc.user_chore_id = ?`,
      [userChoreId]
    );
    const r = rows[0];
    if (!r) return false;
    const p = await todaysProgress(query, r.user_id);
    await ha.fireEvent(EVENTS[kind], {
      child: r.name, username: r.username, user_id: r.user_id,
      chore: r.chore_name, chore_id: r.chore_id, user_chore_id: r.user_chore_id,
      time_of_day: r.time_of_day, date: r.date_assigned,
      by: by?.name || null, by_parent: by ? !!by.isAdmin : null,
      done: p.done, total: p.total, all_done: p.all_done,
    });
    return true;
  } catch (e) {
    reportFailure(e);
    return false;
  }
}

module.exports = { publishUser, removeUser, checkPublished, choreEvent, entityIdsFor, EVENTS };
