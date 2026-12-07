// Children start the robot vacuum for their room from their dashboard.
// Each child has one room entity: a script or button that cleans just their room.
// A plain vacuum entity still works if one was saved before, but cleans everything.
// Before starting, the vacuum the room uses is checked so a busy one isn't sent out again:
// the child's own vacuum if set (homes with one per floor), otherwise the household's.

const ha = require("./homeassistant");
const { getString, getFlag } = require("../server/settings");
const { getUserEntities } = require("../server/users");
const { choresDoneSoFar } = require("./internet-status");
const { logUserActivity } = require("./activity");

const ROOM_DOMAINS = ["script", "button", "vacuum"];
// Offered in the room picker: a vacuum on its own cleans the whole floor.
const ROOM_PICK_DOMAINS = ["script", "button"];
const VACUUM_DOMAINS = ["vacuum"];
const READY_STATES = ["docked", "idle", "paused"];
const COOLDOWN_MS = 60_000;

const SERVICES = { script: "turn_on", button: "press", vacuum: "start" };

const isRoomEntity = id => ROOM_DOMAINS.includes(ha.domainOf(id));
const isVacuumEntity = id => VACUUM_DOMAINS.includes(ha.domainOf(id));
const isReady = state => READY_STATES.includes(String(state));

// Stops a double tap sending it twice.
const lastStart = new Map();

async function settings() {
  const vacuum = await getString("VacuumEntity", null);
  return { vacuum: vacuum && isVacuumEntity(vacuum) ? vacuum : null, afterChores: await getFlag("VacuumAfterChores", false) };
}

async function roomEntity(userId) {
  const [id] = await getUserEntities(userId, "vacuum");
  return id && isRoomEntity(id) ? id : null;
}

async function childVacuum(userId) {
  const [id] = await getUserEntities(userId, "robot");
  return id && isVacuumEntity(id) ? id : null;
}

// The vacuum whose state says whether it's free: the room entity itself if it is one.
const watchedVacuum = (room, s, own) => (room && isVacuumEntity(room) ? room : own || s.vacuum);

async function readState(id) {
  if (!id) return null;
  try {
    const st = await ha.getState(id);
    return { entity_id: id, name: ha.nameOf(st), state: st.state };
  } catch (e) {
    return { entity_id: id, name: id, state: e.status === 404 ? "missing" : "unavailable" };
  }
}

/** What the child's dashboard shows. */
async function status(query, user) {
  const room = await roomEntity(user.user_id);
  if (!room || !ha.isConfigured()) return { available: false };
  const [s, own] = await Promise.all([settings(), childVacuum(user.user_id)]);
  const [roomState, vacuum, choresDone] = await Promise.all([
    readState(room),
    readState(watchedVacuum(room, s, own)),
    s.afterChores ? choresDoneSoFar(query, user) : true,
  ]);
  return {
    available: true,
    room: roomState,
    vacuum,
    ready: vacuum ? isReady(vacuum.state) : true,
    afterChores: s.afterChores,
    choresDone,
  };
}

/** Starts the vacuum for the child's room. Throws { status, message, state? }. */
async function start(query, user) {
  const fail = (status, message, extra = {}) => Object.assign(new Error(message), { status, ...extra });
  if (!ha.isConfigured()) throw fail(503, "Home Assistant isn't connected.");
  const room = await roomEntity(user.user_id);
  if (!room) throw fail(404, "No room is set up for the vacuum yet.");

  const [s, own] = await Promise.all([settings(), childVacuum(user.user_id)]);
  if (s.afterChores && !(await choresDoneSoFar(query, user))) throw fail(403, "Finish your chores first.");

  const since = Date.now() - (lastStart.get(user.user_id) || 0);
  if (since < COOLDOWN_MS) throw fail(429, "It's already on its way.");

  const vacuum = await readState(watchedVacuum(room, s, own));
  if (vacuum && !isReady(vacuum.state)) throw fail(409, `The vacuum is busy (${vacuum.state}).`, { state: vacuum.state });

  const domain = ha.domainOf(room);
  console.log(`Home Assistant: ${domain}.${SERVICES[domain]} ${room} for ${user.name || user.username}`);
  await ha.callService(domain, SERVICES[domain], { entity_id: room });
  lastStart.set(user.user_id, Date.now());

  const name = await readState(room).then(r => r.name).catch(() => room);
  logUserActivity(query, user.user_id, "vacuum", `started the vacuum (${name})`);
  ha.fireEvent("mychores_vacuum_started", { child: user.name, username: user.username, user_id: user.user_id, entity_id: room })
    .catch(e => console.error("Couldn't fire mychores_vacuum_started:", e.message));
  return { entity_id: room, name };
}

module.exports = { ROOM_DOMAINS, ROOM_PICK_DOMAINS, VACUUM_DOMAINS, READY_STATES, SERVICES, isRoomEntity, isVacuumEntity, isReady, status, start, _lastStart: lastStart };
