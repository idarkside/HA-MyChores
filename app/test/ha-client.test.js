const test = require("node:test");
// Keep app logs off stdout, the test runner uses it.
require("../src/server/log").applyLogLevel(process.env.TEST_LOG_LEVEL || "warning");
const assert = require("node:assert/strict");
const { startMockHA } = require("../scripts/mock-ha");

let ha, client;
test.before(async () => {
  ha = await startMockHA({
    token: "abc",
    states: {
      "switch.kid_wifi": { state: "off", attributes: { friendly_name: "Kid Wi-Fi" } },
      "input_boolean.extra": "on",
      "group.both": "off",
      "sensor.temp": "20",
    },
  });
  delete process.env.SUPERVISOR_TOKEN;
  process.env.HA_URL = ha.url + "/";
  process.env.HA_TOKEN = "abc";
  client = require("../src/services/homeassistant");
});
test.after(() => ha.close());

test("reads config and states with the token", async () => {
  assert.equal(client.isConfigured(), true);
  assert.equal((await client.getConfig()).time_zone, "Europe/Paris");
  const states = await client.getStates();
  assert.equal(states.length, 4);
  assert.equal((await client.getState("switch.kid_wifi")).state, "off");
  assert.equal(ha.calls.at(-1).path, "/api/states/switch.kid_wifi");
});

test("lists only switchable entities, sorted by name", async () => {
  client.forgetStates();
  const list = await client.listSwitchableEntities();
  assert.deepEqual(list.map(e => e.entity_id), ["group.both", "input_boolean.extra", "switch.kid_wifi"]);
  assert.ok(!list.some(e => e.entity_id.startsWith("sensor.")));
  assert.equal(list.find(e => e.entity_id === "switch.kid_wifi").name, "Kid Wi-Fi");
});

test("setEntities makes one call per domain and groups use homeassistant.*", async () => {
  const before = ha.serviceCalls().length;
  await client.setEntities(["switch.kid_wifi", "input_boolean.extra", "group.both"], true);
  const made = ha.serviceCalls().slice(before);
  assert.deepEqual(made.map(c => c.path).sort(), ["/api/services/homeassistant/turn_on", "/api/services/input_boolean/turn_on", "/api/services/switch/turn_on"]);
  assert.equal(ha.state("switch.kid_wifi"), "on");
  assert.equal(ha.state("group.both"), "on");
  await client.setEntities(["switch.kid_wifi"], false);
  assert.equal(ha.state("switch.kid_wifi"), "off");
});

test("refuses entities that can't be switched", async () => {
  await assert.rejects(client.setEntities(["sensor.temp"], true), /can't be switched/);
});

test("a wrong token is reported clearly", async () => {
  process.env.HA_TOKEN = "wrong";
  try {
    await assert.rejects(client.getConfig(), err => err.name === "HAError" && err.status === 401 && /refused the token/.test(err.message));
  } finally {
    process.env.HA_TOKEN = "abc";
  }
});

test("an unreachable Home Assistant is reported clearly", async () => {
  process.env.HA_URL = "http://127.0.0.1:1";
  try {
    await assert.rejects(client.getConfig(), err => err.status === 0 && /Can't reach Home Assistant/.test(err.message));
  } finally {
    process.env.HA_URL = ha.url;
  }
});

test("publishes states and fires events", async () => {
  await client.setState("sensor.mychores_test_progress", 2, { done: 2, total: 3 });
  assert.equal(ha.state("sensor.mychores_test_progress"), "2");
  await client.fireEvent("mychores_chore_ticked", { child: "Test" });
  assert.deepEqual(ha.events.at(-1), { event_type: "mychores_chore_ticked", data: { child: "Test" } });
});

test("supervisor mode uses SUPERVISOR_TOKEN", async () => {
  process.env.SUPERVISOR_TOKEN = "abc";
  delete process.env.HA_TOKEN;
  try {
    assert.equal(client.config().mode, "supervisor");
    assert.equal((await client.getConfig()).location_name, "Mock Home");
  } finally {
    delete process.env.SUPERVISOR_TOKEN;
    process.env.HA_TOKEN = "abc";
  }
});
