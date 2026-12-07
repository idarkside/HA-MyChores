// User helpers shared by API routes.

const bcrypt = require("bcryptjs");
const { query } = require("./db");

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

// Default times for new children: start, end, holiday start, holiday end.
const DEFAULT_SLOTS = {
  Morning: ["07:00:00", "08:30:00", "08:00:00", "12:00:00"],
  Afternoon: ["15:30:00", "18:00:00", "12:00:00", "17:00:00"],
  Evening: ["18:00:00", "20:00:00", "17:00:00", "20:30:00"],
};

// The columns the browser may see (never the password hash).
const PUBLIC_FIELDS = [
  "user_id", "username", "name", "dob", "is_admin", "grounded", "internet_Enabled",
  "Current_Internet_Status", "extra_time_end", "holiday_mode", "override",
  "unifi_wlan_id", "unifi_wlan_name",
];

function publicUser(row, entities = null, vacuum = null, pc = null, robot = null) {
  if (!row) return null;
  const out = { ha_entities: entities || [], vacuum_entity: vacuum?.[0] || null, vacuum_robot: robot?.[0] || null, pc };
  for (const f of PUBLIC_FIELDS) out[f] = row[f] ?? null;
  for (const f of ["is_admin", "grounded", "internet_Enabled", "Current_Internet_Status", "holiday_mode", "override"]) out[f] = Number(out[f]) === 1;
  return out;
}

async function ensureDefaultSchedule(userId) {
  for (const day of DAYS) {
    for (const [tod, [s, e, hs, he]] of Object.entries(DEFAULT_SLOTS)) {
      await query(
        `INSERT OR IGNORE INTO InternetSchedules (user_id, day, time_of_day, start_time, end_time, holiday_start_time, holiday_end_time)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [userId, day, tod, s, e, hs, he]
      );
    }
  }
}

const USERNAME = /^[a-zA-Z0-9._-]{2,32}$/;
// Parents can do everything, so they need a longer password than children.
const MIN_PASSWORD = { parent: 8, child: 4 };

/** The reason a password won't do, or null. */
function passwordProblem(password, isParent) {
  const min = isParent ? MIN_PASSWORD.parent : MIN_PASSWORD.child;
  return !password || String(password).length < min ? `${isParent ? "Parent passwords" : "Passwords"} need at least ${min} characters.` : null;
}

/** Create an account. Throws { status, message } for bad input or a taken username. */
async function createUser({ username, password, name, isAdmin = false, dob = null }) {
  username = String(username || "").trim();
  if (!USERNAME.test(username)) throw Object.assign(new Error("Usernames are 2–32 letters, numbers, dots, dashes or underscores."), { status: 400 });
  const problem = passwordProblem(password, isAdmin);
  if (problem) throw Object.assign(new Error(problem), { status: 400 });
  const hash = await bcrypt.hash(String(password), 10);
  try {
    const [result] = await query(
      "INSERT INTO Users (username, password, name, is_admin, dob, Current_Internet_Status) VALUES (?, ?, ?, ?, ?, 0)",
      [username, hash, String(name || username).trim().slice(0, 64), isAdmin ? 1 : 0, dob || null]
    );
    if (!isAdmin) await ensureDefaultSchedule(result.insertId);
    return result.insertId;
  } catch (e) {
    if (e?.code === "SQLITE_CONSTRAINT_UNIQUE") throw Object.assign(new Error("That username is taken."), { status: 409 });
    throw e;
  }
}

/** { user_id: [entity_id, ...] } for the given purpose. */
async function entitiesByUser(purpose = "wifi") {
  const [rows] = await query("SELECT user_id, entity_id FROM UserEntities WHERE purpose = ? ORDER BY entity_id", [purpose]);
  const out = {};
  for (const r of rows) (out[r.user_id] ||= []).push(r.entity_id);
  return out;
}

async function getUserEntities(userId, purpose = "wifi") {
  const [rows] = await query("SELECT entity_id FROM UserEntities WHERE user_id = ? AND purpose = ? ORDER BY entity_id", [userId, purpose]);
  return rows.map(r => r.entity_id);
}

async function setUserEntities(userId, entityIds, purpose = "wifi") {
  const clean = [...new Set((entityIds || []).map(String).map(s => s.trim()).filter(s => /^[a-z_]+\.[a-z0-9_]+$/.test(s)))];
  await query("DELETE FROM UserEntities WHERE user_id = ? AND purpose = ?", [userId, purpose]);
  for (const id of clean) await query("INSERT INTO UserEntities (user_id, purpose, entity_id) VALUES (?, ?, ?)", [userId, purpose, id]);
  return clean;
}

module.exports = { entitiesByUser, getUserEntities, setUserEntities, publicUser, createUser, ensureDefaultSchedule, PUBLIC_FIELDS, passwordProblem, MIN_PASSWORD };
