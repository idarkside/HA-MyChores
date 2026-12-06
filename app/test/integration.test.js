// Needs a throwaway MariaDB on 127.0.0.1:33306 (see README). Skipped if it isn't running.

const test = require("node:test");
// Keep app logs off stdout, the test runner uses it.
require("../src/server/log").applyLogLevel(process.env.TEST_LOG_LEVEL || "warning");
const assert = require("node:assert/strict");
const fs = require("fs");
const os = require("os");
const path = require("path");
const mysql = require("mysql2/promise");
const { startMockHA } = require("../scripts/mock-ha");

const DB = {
  host: process.env.TEST_MYSQL_HOST || "127.0.0.1",
  port: Number(process.env.TEST_MYSQL_PORT) || 33306,
  user: process.env.TEST_MYSQL_USER || "mychores",
  password: process.env.TEST_MYSQL_PASSWORD || "testpass",
  database: process.env.TEST_MYSQL_DATABASE || "mychores_test",
};
if (!/test/i.test(DB.database)) throw new Error(`Refusing to run against "${DB.database}": the test database's name must contain "test"`);

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(check, ms = 5000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await check()) return true;
    await sleep(100);
  }
  return false;
}

async function resetDatabase() {
  const conn = await mysql.createConnection(DB);
  try {
    const [tables] = await conn.query("SELECT table_name AS t FROM information_schema.tables WHERE table_schema = ?", [DB.database]);
    await conn.query("SET FOREIGN_KEY_CHECKS = 0");
    for (const { t } of tables) await conn.query(`DROP TABLE \`${t}\``);
    return true;
  } finally {
    await conn.end();
  }
}

let reachable = true;
let ha, db, time, users, status, generate, drainQueue, query, setup, publish, kidId, choreIds;

test.before(async () => {
  try { await resetDatabase(); } catch (e) {
    reachable = false;
    console.error(`⏭️  Skipping integration tests: test database not reachable (${e.code || e.message})`);
    return;
  }
  ha = await startMockHA({ token: "it", lagMs: 300, states: {
    "switch.kid_wifi": { state: "off", attributes: { friendly_name: "Kid Wi-Fi" } },
    "switch.kid_tv": { state: "off", attributes: { friendly_name: "Kid TV" } },
  } });
  Object.assign(process.env, {
    MYSQL_HOST: DB.host, MYSQL_PORT: String(DB.port), MYSQL_USER: DB.user, MYSQL_PASSWORD: DB.password, MYSQL_DATABASE: DB.database,
    HA_URL: ha.url, HA_TOKEN: "it", DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), "mychores-test-")),
  });
  delete process.env.SUPERVISOR_TOKEN;
  db = require("../src/server/db");
  time = require("../src/server/time");
  users = require("../src/server/users");
  status = require("../src/services/internet-status");
  generate = require("../src/server/jobs/chore-generation").generateTodaysChores;
  drainQueue = require("../src/server/jobs/queue").drainQueue;
  setup = require("../src/server/setup");
  publish = require("../src/services/ha-publish");
  query = db.query;
  globalThis.__mychoresKickQueue = drainQueue; // as startJobs() does

  await db.ready();
  const [[m]] = await query("SELECT String FROM SystemSettings WHERE name = 'InternetControlMethod'");
  assert.equal(m.String, "homeassistant", "new installs with HA available default to the homeassistant method");

});

test.after(async () => {
  if (ha) await ha.close();
  if (db) await db.getPool().end();
});

test("first run: setup creates the household and first parent, once", async t => {
  if (!reachable) return t.skip("no test database");
  assert.equal(await setup.setupNeeded(), true);
  await assert.rejects(setup.runSetup({ household: "  ", name: "Pat", username: "pat", password: "secret1" }), e => e.status === 400);
  // Two at once (say, two phones): exactly one wins.
  const results = await Promise.allSettled([
    setup.runSetup({ household: "  The   Testers ", name: "Pat", username: "pat", password: "secret1" }),
    setup.runSetup({ household: "Intruders", name: "Eve", username: "eve", password: "secret2" }),
  ]);
  assert.equal(results.filter(r => r.status === "fulfilled").length, 1);
  assert.equal(results.find(r => r.status === "rejected").reason.status, 409);
  assert.equal(await setup.setupNeeded(), false);
  const [admins] = await query("SELECT username FROM Users WHERE is_admin = 1");
  assert.equal(admins.length, 1);
  assert.equal(await setup.householdName(), admins[0].username === "pat" ? "The Testers" : "Intruders");
  await assert.rejects(setup.runSetup({ household: "Again", name: "Late", username: "late", password: "secret3" }), e => e.status === 409);
});

test("a child with chores, a schedule and a switch", async t => {
  if (!reachable) return t.skip("no test database");
  kidId = await users.createUser({ username: "kid", password: "pass1234", name: "Kid" });
  // One all-day slot today, so the result doesn't depend on when the test runs.
  await query("DELETE FROM InternetSchedules WHERE user_id = ?", [kidId]);
  await query(
    "INSERT INTO InternetSchedules (user_id, day, time_of_day, start_time, end_time, holiday_start_time, holiday_end_time) VALUES (?, ?, 'Morning', '00:00:00', '23:59:59', '00:00:00', '23:59:59')",
    [kidId, time.weekday()]
  );
  for (const name of ["Make bed", "Brush teeth"]) {
    await query("INSERT INTO Chores (user_id, chore_name, time_of_day, days) VALUES (?, ?, 'Morning', ?)", [kidId, name, time.weekday()]);
  }
  await generate();
  const [rows] = await query("SELECT user_chore_id FROM UserChores WHERE user_id = ? AND date_assigned = ? ORDER BY user_chore_id", [kidId, time.today()]);
  choreIds = rows.map(r => r.user_chore_id);
  assert.equal(choreIds.length, 2);
  assert.deepEqual(await users.setUserEntities(kidId, ["switch.kid_wifi", "not valid!"]), ["switch.kid_wifi"]);
});

// What the "tick a chore" API route does: update, then re-check straight away.
async function tick(id, done = true) {
  await query("UPDATE UserChores SET is_done = ?, date_updated = NOW() WHERE user_chore_id = ?", [done ? 1 : 0, id]);
  await status.reconcileUserById(query, kidId, done ? "chore ticked" : "chore unticked");
}
const lastLog = async () => (await query("SELECT * FROM internet_automation_logs WHERE user_id = ? ORDER BY id DESC LIMIT 1", [kidId]))[0][0];
const queued = async () => (await query("SELECT * FROM Queue WHERE user_id = ?", [kidId]))[0];

test("nothing switches while chores are left", async t => {
  if (!reachable) return t.skip("no test database");
  await tick(choreIds[0]);
  assert.equal((await queued()).length, 0);
  assert.equal(ha.serviceCalls().length, 0);
  assert.equal(ha.state("switch.kid_wifi"), "off");
});

test("ticking the last chore turns the switch on within seconds", async t => {
  if (!reachable) return t.skip("no test database");
  const started = Date.now();
  await tick(choreIds[1]);
  assert.ok(await until(async () => ha.state("switch.kid_wifi") === "on" && (await queued()).length === 0), "switch.kid_wifi should be on and the queue empty");
  const took = Date.now() - started;
  assert.ok(took < 5000, `took ${took} ms`);
  t.diagnostic(`switched on in ${took} ms (with ${ha.options.lagMs} ms of simulated HA lag)`);

  assert.deepEqual(ha.serviceCalls().at(-1), { method: "POST", path: "/api/services/switch/turn_on", body: { entity_id: ["switch.kid_wifi"] } });
  const [[u]] = await query("SELECT Current_Internet_Status FROM Users WHERE user_id = ?", [kidId]);
  assert.equal(u.Current_Internet_Status, 1);
  const log = await lastLog();
  const data = typeof log.data === "string" ? JSON.parse(log.data) : log.data;
  assert.equal(log.status, 1);
  assert.equal(data.method, "homeassistant");
  assert.deepEqual(data.entities, ["switch.kid_wifi"]);
  assert.equal(data.actual_after, true);
});

test("the child's sensors are published to Home Assistant", async t => {
  if (!reachable) return t.skip("no test database");
  const progress = ha.entity("sensor.mychores_kid_progress");
  assert.equal(progress.state, "100");
  assert.equal(progress.attributes.done, 2);
  assert.equal(progress.attributes.total, 2);
  assert.equal(progress.attributes.to_check, 2);
  assert.equal(progress.attributes.unit_of_measurement, "%");
  assert.equal(progress.attributes.friendly_name, "Kid chores");
  const earned = ha.entity("binary_sensor.mychores_kid_wifi_earned");
  assert.equal(earned.state, "on");
  assert.equal(earned.attributes.reason, "Internet Enabled");
});

test("chore events reach Home Assistant", async t => {
  if (!reachable) return t.skip("no test database");
  assert.equal(await publish.choreEvent(query, choreIds[1], "ticked", { name: "Kid", isAdmin: false }), true);
  const e = ha.events.at(-1);
  assert.equal(e.event_type, "mychores_chore_ticked");
  assert.equal(e.data.child, "Kid");
  assert.equal(e.data.chore, "Brush teeth");
  assert.equal(e.data.time_of_day, "Morning");
  assert.equal(e.data.by_parent, false);
  assert.equal(e.data.all_done, true);
  await publish.choreEvent(query, choreIds[1], "confirmed", { name: "Pat", isAdmin: true });
  await publish.choreEvent(query, choreIds[1], "sent_back", { name: "Pat", isAdmin: true });
  assert.deepEqual(ha.events.slice(-2).map(x => x.event_type), ["mychores_chore_confirmed", "mychores_chore_sent_back"]);
  assert.equal(await publish.choreEvent(query, choreIds[1], "nonsense"), false);
});

test("sensors come back after Home Assistant restarts", async t => {
  if (!reachable) return t.skip("no test database");
  ha.remove("sensor.mychores_kid_progress");
  ha.remove("binary_sensor.mychores_kid_wifi_earned");
  await require("../src/server/jobs/access-check").checkAllUsers();
  assert.equal(ha.state("sensor.mychores_kid_progress"), "100");
  assert.equal(ha.state("binary_sensor.mychores_kid_wifi_earned"), "on");
});

test("unticking turns it off again", async t => {
  if (!reachable) return t.skip("no test database");
  await tick(choreIds[1], false);
  assert.ok(await until(async () => ha.state("switch.kid_wifi") === "off" && (await queued()).length === 0));
  assert.equal(ha.state("sensor.mychores_kid_progress"), "50");
  assert.equal(ha.state("binary_sensor.mychores_kid_wifi_earned"), "off");
  assert.equal(ha.entity("binary_sensor.mychores_kid_wifi_earned").attributes.reason, "Pending Chores");
});

test("an entity switched by hand in HA is put right, and partly-on counts as wrong", async t => {
  if (!reachable) return t.skip("no test database");
  await users.setUserEntities(kidId, ["switch.kid_wifi", "switch.kid_tv"]);
  ha.set("switch.kid_tv", "on"); // someone turned the TV on in Home Assistant
  await status.reconcileUserById(query, kidId, "test");
  assert.ok(await until(async () => ha.state("switch.kid_tv") === "off" && (await queued()).length === 0));
  assert.equal(ha.state("switch.kid_wifi"), "off");
});

test("a failed switch is retried later, not lost", async t => {
  if (!reachable) return t.skip("no test database");
  ha.options.failServices = true;
  try {
    await tick(choreIds[1]);
    assert.ok(await until(async () => (await queued()).some(j => j.status === "failed")), "job should be marked failed");
    const [job] = await queued();
    assert.equal(job.attempts, 1);
    assert.equal(Number(job.target_state), 1);
  } finally {
    ha.options.failServices = false;
  }
  // Make the retry due now instead of in 2 minutes.
  await query("UPDATE Queue SET next_attempt_at = NOW() WHERE user_id = ?", [kidId]);
  await drainQueue();
  assert.ok(await until(async () => ha.state("switch.kid_wifi") === "on" && ha.state("switch.kid_tv") === "on" && (await queued()).length === 0));
});

test("nothing assigned: nothing is switched or queued", async t => {
  if (!reachable) return t.skip("no test database");
  await users.setUserEntities(kidId, []);
  const before = ha.serviceCalls().length;
  await tick(choreIds[1], false);
  assert.equal((await queued()).length, 0);
  assert.equal(ha.serviceCalls().length, before);
});

test("vacuum: a room per child, kept apart from Wi-Fi, and 'only after chores'", async t => {
  if (!reachable) return t.skip("no test database");
  const vacuum = require("../src/services/vacuum");
  const settings = require("../src/server/settings");
  ha.set("vacuum.robot", "docked", { friendly_name: "Robot vacuum" });
  ha.set("script.clean_kid_room", "off", { friendly_name: "Clean Kid's room", vacuum: "vacuum.robot" });
  const wifiBefore = await users.getUserEntities(kidId);
  await users.setUserEntities(kidId, ["switch.kid_tv"]);
  await users.setUserEntities(kidId, ["script.clean_kid_room"], "vacuum");
  assert.deepEqual(await users.getUserEntities(kidId), ["switch.kid_tv"]);
  await users.setUserEntities(kidId, wifiBefore);
  const [[row]] = await query("SELECT * FROM Users WHERE user_id = ?", [kidId]);
  const all = await users.entitiesByUser("vacuum");
  assert.equal(users.publicUser(row, null, all[kidId]).vacuum_entity, "script.clean_kid_room");

  await settings.setString("VacuumEntity", "vacuum.robot");
  await settings.setFlag("VacuumAfterChores", true);
  try {
    await tick(choreIds[0], false);
    assert.equal((await vacuum.status(query, row)).choresDone, false);
    await assert.rejects(vacuum.start(query, row), { status: 403 });
    for (const id of choreIds) await tick(id, true);
    await vacuum.start(query, row);
    assert.equal(ha.state("vacuum.robot"), "cleaning");
    assert.ok(await until(async () => (await query("SELECT 1 FROM ActivityLog WHERE user_id = ? AND kind = 'vacuum'", [kidId]))[0].length > 0));
  } finally {
    await settings.setFlag("VacuumAfterChores", false);
    vacuum._lastStart.clear();
  }
});

test("PC: PIN saved encrypted, unlocked over VNC under the Wi-Fi rules, locked when time is up", async t => {
  if (!reachable) return t.skip("no test database");
  process.env.PC_WAKE_MS = "50";
  const pc = require("../src/services/pc");
  const { startMockVnc } = require("../scripts/mock-vnc");
  const vnc = await startMockVnc({ security: "tight", password: "pw", pin: "2468" });
  const kid = async () => (await query("SELECT * FROM Users WHERE user_id = ?", [kidId]))[0][0];
  const row = async () => (await query("SELECT * FROM UserPcs WHERE user_id = ?", [kidId]))[0][0];
  try {
    await assert.rejects(pc.save(query, kidId, { host: vnc.host }), { status: 400 });
    await assert.rejects(pc.save(query, kidId, { host: "http://bad host", pin: "1" }), { status: 400 });
    const saved = await pc.save(query, kidId, { host: `${vnc.host}:${vnc.port}`, vnc_password: "pw", pin: "2468" });
    assert.deepEqual(saved, { host: vnc.host, port: vnc.port, has_password: true, has_pin: true, press_enter: false, lock_keys: "win_l", lock_when_time_ends: true, locked_sensor: null });
    const stored = await row();
    assert.match(stored.pin, /^v1:/);
    assert.ok(!stored.pin.includes("2468") && !stored.vnc_password.includes("pw"));
    // Saving again without the secrets keeps them.
    await pc.save(query, kidId, { host: vnc.host, port: vnc.port, press_enter: false });
    assert.equal((await row()).pin, stored.pin);
    assert.equal((await pc.test(query, kidId, { host: vnc.host, port: vnc.port })).name, "KIDS-PC");
    assert.equal((await pc.summariesByUser(query))[kidId].has_pin, true);

    // Chores are done from the vacuum test, so the child may unlock.
    for (const id of choreIds) await tick(id, true);
    assert.equal((await pc.status(query, await kid())).allowed, true);
    await pc.unlock(query, await kid());
    assert.equal(vnc.state.locked, false);
    assert.equal(vnc.pressed(), " [BS][BS][BS][BS]2468");
    assert.ok((await row()).unlocked_at);
    await assert.rejects(pc.unlock(query, await kid()), { status: 429 });
    pc._lastAction.clear();

    // Still allowed: left alone. Time up: locked with Windows+L.
    await pc.autoLock(query, await kid(), { enabled: true });
    assert.equal(vnc.state.locked, false);
    await pc.autoLock(query, await kid(), { enabled: false, status: "Outside Allowed Time" });
    assert.equal(vnc.state.locked, true);
    assert.equal((await row()).unlocked_at, null);
    assert.ok(await until(async () => (await query("SELECT 1 FROM ActivityLog WHERE user_id = ? AND kind = 'pc' AND text LIKE '%time''s up%'", [kidId]))[0].length > 0));

    // Chores left: the child can't, a parent can, and a parent's unlock isn't locked again.
    await tick(choreIds[0], false);
    await assert.rejects(pc.unlock(query, await kid()), { status: 403, message: /chores/ });
    await pc.unlock(query, await kid(), { by: "Pat" });
    assert.equal(vnc.state.locked, false);
    await pc.autoLock(query, await kid(), { enabled: false });
    assert.equal(vnc.state.locked, false);
    await pc.lock(query, await kid(), { by: "Pat" });
    assert.equal(vnc.state.locked, true);
    pc._lastAction.clear();

    // A locked sensor that says unlocked stops the PIN being typed into an open desktop.
    ha.set("binary_sensor.kid_pc_locked", "off", { friendly_name: "Kid PC locked" });
    await pc.save(query, kidId, { host: vnc.host, port: vnc.port, locked_sensor: "binary_sensor.kid_pc_locked" });
    vnc.reset();
    await assert.rejects(pc.unlock(query, await kid(), { by: "Pat" }), { status: 409 });
    assert.equal(vnc.pressed(), "");
    await pc.save(query, kidId, { host: vnc.host, port: vnc.port, locked_sensor: null });

    // A wrong VNC password: the error says so, and failed auto-locks are counted.
    await pc.save(query, kidId, { host: vnc.host, port: vnc.port, vnc_password: "nope" });
    await assert.rejects(pc.test(query, kidId, { host: vnc.host, port: vnc.port }), { status: 502, message: /password was wrong/ });
    await query("UPDATE UserPcs SET unlocked_at = NOW(), unlocked_by_parent = 0 WHERE user_id = ?", [kidId]);
    await pc.autoLock(query, await kid(), { enabled: false });
    assert.equal((await row()).lock_tries, 1);

    await pc.remove(query, kidId);
    assert.equal((await pc.status(query, await kid())).available, false);
  } finally {
    for (const id of choreIds) await tick(id, true);
    await vnc.close();
  }
});

test("renaming a child moves their sensors; deleting removes them", async t => {
  if (!reachable) return t.skip("no test database");
  await query("UPDATE Users SET username = 'sam.k' WHERE user_id = ?", [kidId]);
  await status.reconcileUserById(query, kidId, "renamed");
  assert.equal(ha.entity("sensor.mychores_kid_progress"), undefined);
  assert.ok(ha.entity("sensor.mychores_sam_k_progress"));
  await publish.removeUser({ user_id: kidId, username: "sam.k" });
  assert.equal(ha.entity("sensor.mychores_sam_k_progress"), undefined);
  assert.equal(ha.entity("binary_sensor.mychores_sam_k_wifi_earned"), undefined);
});
