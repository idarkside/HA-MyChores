// Internet access rules, shared by the minute check and the API routes.

const time = require("../server/time");
const { getDriver, getControlMethod } = require("./internet-control");
const { publishUser } = require("./ha-publish");

async function getUserChores(query, userId) {
  const [chores] = await query(
    `SELECT a.user_chore_id, b.time_of_day, b.chore_name, b.days, a.is_done, a.is_confirmed, a.date_assigned
     FROM UserChores AS a
     JOIN Chores AS b ON a.chore_id = b.chore_id
     WHERE a.date_assigned = ? AND a.user_id = ?`,
    [time.today(), userId]
  );
  return chores;
}

async function getUserSchedule(query, userId) {
  const [schedule] = await query("SELECT * FROM InternetSchedules WHERE user_id = ? AND day = ?", [userId, time.weekday()]);
  return schedule;
}

function slotTimes(user) {
  const holiday = Number(user.holiday_mode) === 1;
  return {
    startOf: s => time.atToday(holiday ? s.holiday_start_time : s.start_time),
    endOf: s => time.atToday(holiday ? s.holiday_end_time : s.end_time),
  };
}

// Each part of the day that has started needs its chores and the earlier ones.
// Morning chores only need ticking; later parts of the day also need a parent's check.
function requiredChoresDone(user, schedule, chores, now = new Date()) {
  const { startOf } = slotTimes(user);
  const slot = name => schedule.find(s => String(s.time_of_day).toLowerCase() === name);
  const required = new Set();
  const morning = slot("morning"), afternoon = slot("afternoon"), evening = slot("evening");
  if (morning && now >= startOf(morning)) required.add("Morning");
  if (afternoon && now >= startOf(afternoon)) ["Morning", "Afternoon"].forEach(t => required.add(t));
  if (evening && now >= startOf(evening)) ["Morning", "Afternoon", "Evening"].forEach(t => required.add(t));

  const weekday = time.weekday();
  return [...required].every(slotName =>
    chores
      .filter(c => c.time_of_day === slotName && String(c.days).includes(weekday))
      .every(c => (slotName === "Morning" ? Number(c.is_done) : Number(c.is_done) && Number(c.is_confirmed)))
  );
}

async function choresDoneSoFar(query, user) {
  const [schedule, chores] = await Promise.all([getUserSchedule(query, user.user_id), getUserChores(query, user.user_id)]);
  return requiredChoresDone(user, schedule, chores);
}

async function evaluateInternetStatus(query, user) {
  const now = new Date();

  if (Number(user.override)) return { status: "Override Enabled", enabled: true };
  if (Number(user.grounded)) return { status: "Grounded", enabled: false };

  const [schedule, chores] = await Promise.all([getUserSchedule(query, user.user_id), getUserChores(query, user.user_id)]);
  if (!schedule.length) return { status: "No Schedule Found", enabled: false };

  const { startOf, endOf } = slotTimes(user);
  const allChoresCompleted = requiredChoresDone(user, schedule, chores, now);

  const withinScheduleTime = schedule.some(s => now >= startOf(s) && now <= endOf(s));
  const nextSchedule = schedule.find(s => startOf(s) > now);

  if (nextSchedule && !withinScheduleTime) {
    if (user.extra_time_end && new Date(user.extra_time_end) > now) return { status: "Using Extra Time", enabled: true };
    return { status: "Between Schedule Periods", enabled: false };
  }

  if (!withinScheduleTime) {
    if (user.extra_time_end && new Date(user.extra_time_end) > now) return { status: "Using Extra Time", enabled: true };
    return { status: "Outside Allowed Time", enabled: false };
  }

  return { status: allChoresCompleted ? "Internet Enabled" : "Pending Chores", enabled: allChoresCompleted };
}

async function writeLog(query, userId, data, ok = true) {
  try {
    await query("INSERT INTO internet_automation_logs (user_id, data, status) VALUES (?, ?, ?)", [userId, JSON.stringify(data), ok ? 1 : 0]);
  } catch (error) {
    console.error(`Failed to write internet log for user ${userId}:`, error.message);
  }
}

// Queue a change unless one is already waiting. A waiting job with the other
// target gets retargeted; an active job is left alone.
async function addToQueue(query, userId, username, taskType, targetState) {
  const target = targetState ? 1 : 0;
  try {
    const [existing] = await query(
      `SELECT id, status, target_state FROM Queue
       WHERE user_id = ? AND task_type = ? AND status IN ('pending', 'failed', 'active')
       ORDER BY id DESC LIMIT 1`,
      [userId, taskType]
    );

    if (existing.length) {
      const job = existing[0];
      if (job.status !== "active" && Number(job.target_state) !== target) {
        await query(
          `UPDATE Queue SET target_state = ?, status = 'pending', next_attempt_at = NULL
           WHERE id = ? AND status IN ('pending', 'failed')`,
          [target, job.id]
        );
        console.log(`${username}: queued ${taskType} job ${job.id} retargeted → ${target ? "ON" : "OFF"}`);
        kickQueue();
      }
      return;
    }

    await query("INSERT INTO Queue (user_id, user, task_type, target_state, status) VALUES (?, ?, ?, ?, 'pending')", [userId, username, taskType, target]);
    console.log(`${username} queued for ${taskType} → ${target ? "ON" : "OFF"}`);
    kickQueue();
  } catch (error) {
    console.error("Error adding to queue:", error);
  }
}

// Ask the queue worker to run now rather than at its next 3-second tick.
function kickQueue() {
  const kick = globalThis.__mychoresKickQueue;
  if (typeof kick === "function") setImmediate(kick);
}

async function reconcileUser(query, user, opts = {}) {
  const result = await reconcile(query, user, opts);
  if (result) await publishUser(query, user, result);
  return result;
}

async function reconcile(query, user, { method, run } = {}) {
  if (Number(user.is_admin)) return null;
  const controlMethod = method || (await getControlMethod(query));
  const driver = getDriver(controlMethod);
  const result = await evaluateInternetStatus(query, user);
  const expected = result.enabled ? 1 : 0;
  const recorded = Number(user.Current_Internet_Status) === 1 ? 1 : 0;

  // Track-only: the recorded state simply follows what was earned.
  if (!driver.switches) {
    if (recorded !== expected) {
      await query("UPDATE Users SET Current_Internet_Status = ? WHERE user_id = ?", [expected, user.user_id]);
      await writeLog(query, user.user_id, { method: driver.id, type: "tracked", requested_enabled: !!expected, changed: true });
      console.log(`${user.name}: ${result.status} (${expected ? "ON" : "OFF"}, tracked only)`);
    }
    return result;
  }

  const r = run || driver.createRun();
  if (!(await driver.hasTarget(user, query, r))) return result;

  const state = await driver.getState(query, user, r);
  if (state.enabled === null) {
    console.log(`${user.name}: can't read Wi-Fi state (${state.reason})`);
    return result;
  }

  if (state.mixed || state.enabled !== result.enabled) {
    console.log(`${user.name}: ${result.status}; expected ${expected ? "ON" : "OFF"}, actually ${state.mixed ? "partly on" : state.enabled ? "ON" : "OFF"}. Queuing fix…`);
    await addToQueue(query, user.user_id, user.name, "internet", expected);
    return result;
  }

  if (recorded !== expected) {
    await query("UPDATE Users SET Current_Internet_Status = ? WHERE user_id = ?", [expected, user.user_id]);
    await writeLog(query, user.user_id, {
      method: driver.id,
      type: "reconciliation",
      ...driver.describe(user),
      expected_enabled: result.enabled,
      actual_enabled: state.enabled,
      changed: false,
    });
  }
  return result;
}

// Never throws: the minute check catches anything missed.
async function reconcileUserById(query, userId, trigger = "change") {
  try {
    const [users] = await query("SELECT * FROM Users WHERE user_id = ? LIMIT 1", [userId]);
    if (!users.length) return null;
    console.log(`Instant internet re-check for ${users[0].name} (${trigger})`);
    return await reconcileUser(query, users[0]);
  } catch (error) {
    console.error(`Instant internet re-check failed for user ${userId}:`, error);
    return null;
  }
}

module.exports = { evaluateInternetStatus, choresDoneSoFar, addToQueue, reconcileUser, reconcileUserById, writeLog, kickQueue };
