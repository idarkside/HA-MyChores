const test = require("node:test");
// Keep app logs off stdout, the test runner uses it.
require("../src/server/log").applyLogLevel(process.env.TEST_LOG_LEVEL || "warning");
const assert = require("node:assert/strict");
const { startMockHA } = require("../scripts/mock-ha");

// Stand-ins for the database-backed helpers, set before vacuum.js reads them.
const fake = { settings: {}, flags: {}, rooms: {}, robots: {}, choresDone: true };
const settings = require("../src/server/settings");
settings.getString = async (name, fallback) => fake.settings[name] ?? fallback;
settings.getFlag = async (name, fallback) => fake.flags[name] ?? fallback;
require("../src/server/users").getUserEntities = async (userId, purpose) => {
  const id = { vacuum: fake.rooms, robot: fake.robots }[purpose]?.[userId];
  return id ? [id] : [];
};
require("../src/services/internet-status").choresDoneSoFar = async () => fake.choresDone;

let ha, vacuum;
const activity = [];
const query = async (sql, params) => {
  if (sql.startsWith("SELECT name FROM Users")) return [[{ name: "Sam" }]];
  if (sql.startsWith("INSERT INTO ActivityLog")) activity.push(params[2]);
  return [[]];
};
const sam = { user_id: 2, name: "Sam", username: "sam" };
const wait = ms => new Promise(r => setTimeout(r, ms));

test.before(async () => {
  ha = await startMockHA({
    token: "t",
    states: {
      "vacuum.robot": { state: "docked", attributes: { friendly_name: "Robot vacuum" } },
      "vacuum.upstairs": { state: "docked", attributes: { friendly_name: "Upstairs vacuum" } },
      "script.clean_sams_room": { state: "off", attributes: { friendly_name: "Clean Sam's room", vacuum: "vacuum.robot" } },
      "button.vacuum_kitchen": { state: "unknown", attributes: { friendly_name: "Vacuum the kitchen" } },
      "switch.lamp": "off",
    },
  });
  delete process.env.SUPERVISOR_TOKEN;
  process.env.HA_URL = ha.url;
  process.env.HA_TOKEN = "t";
  vacuum = require("../src/services/vacuum");
});
test.after(() => ha.close());
test.beforeEach(() => {
  fake.settings = { VacuumEntity: "vacuum.robot" };
  fake.flags = {};
  fake.rooms = { 2: "script.clean_sams_room" };
  fake.robots = {};
  fake.choresDone = true;
  vacuum._lastStart.clear();
  ha.set("vacuum.robot", "docked");
  ha.calls.length = 0;
  ha.events.length = 0;
  activity.length = 0;
});

test("only scripts, buttons and vacuums can be a room", () => {
  assert.equal(vacuum.isRoomEntity("script.clean_sams_room"), true);
  assert.equal(vacuum.isRoomEntity("button.vacuum_kitchen"), true);
  assert.equal(vacuum.isRoomEntity("vacuum.robot"), true);
  assert.equal(vacuum.isRoomEntity("switch.lamp"), false);
});

test("the room picker offers scripts and buttons, not whole vacuums", () => {
  assert.deepEqual(vacuum.ROOM_PICK_DOMAINS, ["script", "button"]);
});

test("status shows the room and the vacuum's state", async () => {
  const st = await vacuum.status(query, sam);
  assert.equal(st.available, true);
  assert.equal(st.room.name, "Clean Sam's room");
  assert.equal(st.vacuum.state, "docked");
  assert.equal(st.ready, true);
});

test("no room means no button", async () => {
  fake.rooms = {};
  assert.deepEqual(await vacuum.status(query, sam), { available: false });
  await assert.rejects(vacuum.start(query, sam), { status: 404 });
});

test("starting runs the room script, logs it and fires an event", async () => {
  const r = await vacuum.start(query, sam);
  assert.equal(r.entity_id, "script.clean_sams_room");
  const call = ha.serviceCalls().at(-1);
  assert.equal(call.path, "/api/services/script/turn_on");
  assert.deepEqual(call.body, { entity_id: "script.clean_sams_room" });
  assert.equal(ha.state("vacuum.robot"), "cleaning");
  await wait(100);
  assert.equal(ha.events.at(-1).event_type, "mychores_vacuum_started");
  assert.equal(ha.events.at(-1).data.username, "sam");
  assert.match(activity.at(-1), /Sam · started the vacuum/);
});

test("a busy vacuum isn't sent out again", async () => {
  ha.set("vacuum.robot", "cleaning");
  await assert.rejects(vacuum.start(query, sam), { status: 409, state: "cleaning" });
  assert.equal(ha.serviceCalls().length, 0);
});

test("a second tap within a minute is refused", async () => {
  await vacuum.start(query, sam);
  ha.set("vacuum.robot", "docked");
  await assert.rejects(vacuum.start(query, sam), { status: 429 });
});

test("a button room is pressed", async () => {
  fake.rooms = { 2: "button.vacuum_kitchen" };
  await vacuum.start(query, sam);
  assert.equal(ha.serviceCalls().at(-1).path, "/api/services/button/press");
});

test("a vacuum room is started and checks its own state", async () => {
  fake.rooms = { 2: "vacuum.robot" };
  fake.settings = {};
  await vacuum.start(query, sam);
  assert.equal(ha.serviceCalls().at(-1).path, "/api/services/vacuum/start");
  vacuum._lastStart.clear();
  await assert.rejects(vacuum.start(query, sam), { status: 409 });
});

test("a room's own vacuum is checked instead of the household's", async () => {
  fake.robots = { 2: "vacuum.upstairs" };
  ha.set("vacuum.robot", "cleaning");
  const st = await vacuum.status(query, sam);
  assert.equal(st.vacuum.entity_id, "vacuum.upstairs");
  await vacuum.start(query, sam);
  vacuum._lastStart.clear();
  ha.set("vacuum.upstairs", "cleaning");
  await assert.rejects(vacuum.start(query, sam), { status: 409 });
});

test("without a household vacuum there's no busy check", async () => {
  fake.settings = {};
  ha.set("vacuum.robot", "cleaning");
  const st = await vacuum.status(query, sam);
  assert.equal(st.vacuum, null);
  assert.equal(st.ready, true);
  await vacuum.start(query, sam);
});

test("'only after chores' blocks it until chores are done", async () => {
  fake.flags = { VacuumAfterChores: true };
  fake.choresDone = false;
  assert.equal((await vacuum.status(query, sam)).choresDone, false);
  await assert.rejects(vacuum.start(query, sam), { status: 403 });
  fake.choresDone = true;
  await vacuum.start(query, sam);
});
