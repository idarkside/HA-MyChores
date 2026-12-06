// Unlocking a child's Windows PC by typing their PIN over VNC, and locking it again.
// The VNC server must run as a Windows service so it can reach the lock screen.

const vnc = require("./vnc");
const ha = require("./homeassistant");
const { seal, unseal } = require("../server/sealed");
const { evaluateInternetStatus } = require("./internet-status");
const { logUserActivity } = require("./activity");
const { notifyParents } = require("./push");

const COOLDOWN_MS = 30_000;
const LOCK_TRIES = 5;
// Time for the lock screen to wake and show the PIN box.
const WAKE_MS = Number(process.env.PC_WAKE_MS) || 2500;
const LOCK_KEYS = ["win_l", "ctrl_alt_del"];
const SENSOR_DOMAINS = ["binary_sensor", "sensor", "input_boolean"];

const lastAction = new Map();
const fail = (status, message) => Object.assign(new Error(message), { status });

const HOST = /^[a-zA-Z0-9]([a-zA-Z0-9.-]{0,251}[a-zA-Z0-9])?$|^\[?[0-9a-fA-F:]+\]?$/;

async function getPc(query, userId) {
  const [rows] = await query("SELECT * FROM UserPcs WHERE user_id = ? LIMIT 1", [userId]);
  return rows[0] || null;
}

/** What parents see. Never the PIN or password. */
function summary(row) {
  if (!row) return null;
  return {
    host: row.host,
    port: Number(row.port),
    has_password: !!row.vnc_password,
    has_pin: !!row.pin,
    press_enter: !!Number(row.press_enter),
    lock_keys: row.lock_keys,
    lock_when_time_ends: !!Number(row.lock_when_time_ends),
    locked_sensor: row.locked_sensor || null,
  };
}

async function summariesByUser(query) {
  const [rows] = await query("SELECT * FROM UserPcs");
  return Object.fromEntries(rows.map(r => [r.user_id, summary(r)]));
}

// Turns form input into clean values. Blank secrets mean "keep the saved one".
function clean(input, existing, { needPin = true } = {}) {
  let host = String(input.host || "").trim().replace(/^vnc:\/\//i, "");
  let port = Number(input.port) || null;
  const m = /^([^:\]]+):(\d+)$/.exec(host);
  if (m) { host = m[1]; port ||= Number(m[2]); }
  if (!host || !HOST.test(host)) throw fail(400, "Enter the PC's name or IP address, like 192.168.1.50.");
  port ||= 5900;
  if (port < 1 || port > 65535) throw fail(400, "The VNC port should be a number like 5900.");

  const pin = input.pin ? String(input.pin) : null;
  if (pin && (pin.length > 64 || /[\r\n]/.test(pin))) throw fail(400, "That PIN looks wrong.");
  const password = input.vnc_password ? String(input.vnc_password) : null;
  if (needPin && !pin && !existing?.pin) throw fail(400, "Enter the PIN they use to sign in to Windows.");

  const lockKeys = LOCK_KEYS.includes(input.lock_keys) ? input.lock_keys : existing?.lock_keys || "win_l";
  const sensor = input.locked_sensor ? String(input.locked_sensor) : null;
  if (sensor && !SENSOR_DOMAINS.includes(ha.domainOf(sensor))) throw fail(400, "Pick a sensor that shows whether the PC is locked.");
  return {
    host, port, pin, password, lockKeys, sensor,
    pressEnter: !!input.press_enter,
    lockWhenTimeEnds: input.lock_when_time_ends === undefined ? true : !!input.lock_when_time_ends,
  };
}

async function save(query, userId, input) {
  const existing = await getPc(query, userId);
  const v = clean(input, existing);
  await query(
    `INSERT INTO UserPcs (user_id, host, port, vnc_password, pin, press_enter, lock_keys, lock_when_time_ends, locked_sensor)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (user_id) DO UPDATE SET host = excluded.host, port = excluded.port,
       vnc_password = COALESCE(excluded.vnc_password, vnc_password), pin = COALESCE(excluded.pin, pin),
       press_enter = excluded.press_enter, lock_keys = excluded.lock_keys,
       lock_when_time_ends = excluded.lock_when_time_ends, locked_sensor = excluded.locked_sensor`,
    [userId, v.host, v.port, v.password ? seal(v.password) : null, v.pin ? seal(v.pin) : null, v.pressEnter ? 1 : 0, v.lockKeys, v.lockWhenTimeEnds ? 1 : 0, v.sensor]
  );
  return summary(await getPc(query, userId));
}

async function remove(query, userId) {
  await query("DELETE FROM UserPcs WHERE user_id = ?", [userId]);
}

function secrets(pc) {
  try {
    return { password: unseal(pc.vnc_password) || "", pin: unseal(pc.pin) };
  } catch {
    throw fail(409, "The saved PIN can't be read any more, because the add-on's secrets were reset. Enter the VNC password and PIN again.");
  }
}

async function session(pc, password) {
  try {
    return await vnc.connect({ host: pc.host, port: Number(pc.port), password });
  } catch (e) {
    throw fail(502, e.message);
  }
}

/** Log in with the form's details (or the saved ones) and disconnect. Types nothing. */
async function test(query, userId, input) {
  const existing = await getPc(query, userId);
  const v = clean(input, existing, { needPin: false });
  const password = v.password ?? (existing ? secrets(existing).password : "");
  const s = await session({ host: v.host, port: v.port }, password);
  s.close();
  return { name: s.name };
}

// on / Locked means locked. null when there's no sensor or it can't be read.
async function sensorLocked(pc) {
  if (!pc.locked_sensor || !ha.isConfigured()) return null;
  try {
    const st = String((await ha.getState(pc.locked_sensor)).state).toLowerCase();
    if (["on", "locked", "true"].includes(st)) return true;
    if (["off", "unlocked", "false"].includes(st)) return false;
  } catch {}
  return null;
}

const REASONS = {
  "Pending Chores": "Finish the chores due so far first.",
  Grounded: "You're grounded right now.",
  "Between Schedule Periods": "It isn't PC time right now.",
  "Outside Allowed Time": "It isn't PC time right now.",
  "No Schedule Found": "No times are set up yet.",
};

/** What the dashboard shows. */
async function status(query, user) {
  const pc = await getPc(query, user.user_id);
  if (!pc) return { available: false };
  const [rule, locked] = await Promise.all([evaluateInternetStatus(query, user), sensorLocked(pc)]);
  return {
    available: true,
    allowed: rule.enabled,
    reason: rule.enabled ? null : REASONS[rule.status] || rule.status,
    locked,
    unlockedByMyChores: !!pc.unlocked_at,
    byParent: !!Number(pc.unlocked_by_parent),
    lockWhenTimeEnds: !!Number(pc.lock_when_time_ends),
  };
}

function fire(event, user, data) {
  if (!ha.isConfigured()) return;
  ha.fireEvent(event, { child: user.name, username: user.username, user_id: user.user_id, ...data })
    .catch(e => console.error(`Couldn't fire ${event}:`, e.message));
}

function cooldown(userId) {
  const since = Date.now() - (lastAction.get(userId) || 0);
  if (since < COOLDOWN_MS) throw fail(429, "Hang on, it's still working on the last one.");
  lastAction.set(userId, Date.now());
}

/**
 * Wake the lock screen and type the PIN. A parent (by = their name) skips the
 * rules, and their unlock isn't locked again automatically.
 */
async function unlock(query, user, { by = null } = {}) {
  const pc = await getPc(query, user.user_id);
  if (!pc) throw fail(404, "No PC is set up for this child yet.");
  if (!by) {
    const rule = await evaluateInternetStatus(query, user);
    if (!rule.enabled) throw fail(403, REASONS[rule.status] || rule.status);
  }
  if ((await sensorLocked(pc)) === false) throw fail(409, "The PC is already unlocked.");
  const { password, pin } = secrets(pc);
  if (!pin) throw fail(409, "No PIN is saved for this PC.");
  cooldown(user.user_id);

  console.log(`PC: unlocking ${user.name}'s PC at ${pc.host}${by ? ` for ${by}` : ""}`);
  const s = await session(pc, password).catch(e => { lastAction.delete(user.user_id); throw e; });
  try {
    // Wake the screen and lift the lock picture, clear anything typed, then the PIN.
    await s.tap(vnc.KEYS.space);
    await s.wait(WAKE_MS);
    for (let i = 0; i < 4; i++) await s.tap(vnc.KEYS.BackSpace);
    await s.type(pin);
    if (Number(pc.press_enter)) await s.tap(vnc.KEYS.Return);
    await s.wait(200);
  } finally {
    s.close();
  }

  await query("UPDATE UserPcs SET unlocked_at = CURRENT_TIMESTAMP, unlocked_by_parent = ?, lock_tries = 0 WHERE user_id = ?", [by ? 1 : 0, user.user_id]);
  logUserActivity(query, user.user_id, "pc", by ? `PC unlocked by ${by}` : "unlocked their PC");
  fire("mychores_pc_unlocked", user, { by: by || user.name });
  return { success: true };
}

/** Lock with Windows+L, or Ctrl+Alt+Del then Enter on "Lock". */
async function lock(query, user, { by = null, reason = null } = {}) {
  const pc = await getPc(query, user.user_id);
  if (!pc) throw fail(404, "No PC is set up for this child yet.");
  const done = async already => {
    await query("UPDATE UserPcs SET unlocked_at = NULL, unlocked_by_parent = 0, lock_tries = 0 WHERE user_id = ?", [user.user_id]);
    if (already) return { success: true, already: true };
    logUserActivity(query, user.user_id, "pc", by ? `PC locked by ${by}` : reason ? `PC locked (${reason})` : "locked their PC");
    fire("mychores_pc_locked", user, { by: by || null, reason: reason || null });
    return { success: true };
  };
  if ((await sensorLocked(pc)) === true) return done(true);

  const { password } = secrets(pc);
  console.log(`PC: locking ${user.name}'s PC at ${pc.host}${reason ? ` (${reason})` : ""}`);
  const s = await session(pc, password);
  try {
    if (pc.lock_keys === "ctrl_alt_del") {
      await s.combo([vnc.KEYS.Control_L, vnc.KEYS.Alt_L, vnc.KEYS.Delete]);
      await s.wait(2500);
      await s.tap(vnc.KEYS.Return);
    } else {
      await s.combo([vnc.KEYS.Super_L, "l".charCodeAt(0)]);
    }
    await s.wait(200);
  } finally {
    s.close();
  }
  return done(false);
}

/**
 * Called every minute with the child's current access. Locks a PC that MyChores
 * unlocked for the child once their time is up. Parents' unlocks are left alone.
 */
async function autoLock(query, user, rule) {
  if (!rule || rule.enabled) return;
  const pc = await getPc(query, user.user_id);
  if (!pc || !pc.unlocked_at || Number(pc.unlocked_by_parent) || !Number(pc.lock_when_time_ends)) return;
  if (Number(pc.lock_tries) >= LOCK_TRIES) return;
  try {
    await lock(query, user, { reason: "time's up" });
  } catch (e) {
    const tries = Number(pc.lock_tries) + 1;
    await query("UPDATE UserPcs SET lock_tries = ? WHERE user_id = ?", [tries, user.user_id]);
    console.error(`PC: couldn't lock ${user.name}'s PC (try ${tries} of ${LOCK_TRIES}): ${e.message}`);
    if (tries >= LOCK_TRIES) {
      notifyParents(query, "pc_failed", {
        title: `Couldn't lock ${user.name}'s PC`,
        body: `${e.message} Their time is up, but the PC is still unlocked.`,
        url: "/admin",
        tag: `pc-${user.user_id}`,
      });
    }
  }
}

module.exports = { getPc, summary, summariesByUser, save, remove, test, status, unlock, lock, autoLock, SENSOR_DOMAINS, LOCK_KEYS, _lastAction: lastAction };
