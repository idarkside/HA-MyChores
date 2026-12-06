const test = require("node:test");
// Keep app logs off stdout, the test runner uses it.
require("../src/server/log").applyLogLevel(process.env.TEST_LOG_LEVEL || "warning");
const assert = require("node:assert/strict");
const { startMockHA } = require("../scripts/mock-ha");

let ha, driver;
const noQuery = async () => { throw new Error("the driver shouldn't need the database when ha_entities is given"); };
const kid = (...ids) => ({ user_id: 1, name: "Kid", ha_entities: ids });

test.before(async () => {
  ha = await startMockHA({ token: "t", states: { "switch.a": "off", "switch.b": "off", "light.c": "on", "sensor.x": "5" } });
  delete process.env.SUPERVISOR_TOKEN;
  process.env.HA_URL = ha.url;
  process.env.HA_TOKEN = "t";
  driver = require("../src/services/internet-control").getDriver("homeassistant");
});
test.after(() => ha.close());

test("off when every entity is off", async () => {
  ha.set("switch.a", "off"); ha.set("switch.b", "off");
  const st = await driver.getState(noQuery, kid("switch.a", "switch.b"), driver.createRun());
  assert.equal(st.enabled, false);
  assert.equal(st.mixed, false);
  assert.deepEqual(st.detail.entities.map(e => e.state), ["off", "off"]);
});

test("on when every entity is on", async () => {
  ha.set("switch.a", "on"); ha.set("light.c", "on");
  const st = await driver.getState(noQuery, kid("switch.a", "light.c"), driver.createRun());
  assert.equal(st.enabled, true);
  assert.equal(st.mixed, false);
});

test("mixed when only some are on", async () => {
  ha.set("switch.a", "on"); ha.set("switch.b", "off");
  const st = await driver.getState(noQuery, kid("switch.a", "switch.b"), driver.createRun());
  assert.equal(st.enabled, false);
  assert.equal(st.mixed, true);
});

test("unknown (null) when an entity is unavailable or missing", async () => {
  ha.set("switch.b", "unavailable");
  let st = await driver.getState(noQuery, kid("switch.a", "switch.b"), driver.createRun());
  assert.equal(st.enabled, null);
  assert.match(st.reason, /unavailable/);
  st = await driver.getState(noQuery, kid("switch.gone"), driver.createRun());
  assert.equal(st.enabled, null);
  assert.match(st.reason, /not in Home Assistant/);
  ha.set("switch.b", "off");
});

test("unknown (null) with a reason when Home Assistant can't be reached", async () => {
  process.env.HA_URL = "http://127.0.0.1:1";
  try {
    const st = await driver.getState(noQuery, kid("switch.a"), driver.createRun());
    assert.equal(st.enabled, null);
    assert.match(st.reason, /Can't reach/);
  } finally {
    process.env.HA_URL = ha.url;
  }
});

test("no entities means no target", async () => {
  assert.equal(await driver.hasTarget(kid(), noQuery, driver.createRun()), false);
  assert.equal((await driver.getState(noQuery, kid(), driver.createRun())).enabled, null);
});

test("setState switches every entity", async () => {
  ha.set("switch.a", "off"); ha.set("light.c", "off");
  await driver.setState(noQuery, kid("switch.a", "light.c"), true, driver.createRun());
  assert.equal(ha.state("switch.a"), "on");
  assert.equal(ha.state("light.c"), "on");
  await driver.setState(noQuery, kid("switch.a", "light.c"), false, driver.createRun());
  assert.equal(ha.state("switch.a"), "off");
});

test("reads entities from the database when not given", async () => {
  const q = async sql => (/UserEntities/.test(sql) ? [[{ user_id: 7, entity_id: "switch.a" }]] : [[]]);
  const run = driver.createRun();
  assert.deepEqual(await driver.entitiesFor(q, { user_id: 7 }, run), ["switch.a"]);
  assert.deepEqual(await driver.entitiesFor(q, { user_id: 8 }, run), []);
});
