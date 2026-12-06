// Wi-Fi change queue. One job at a time, retried every 2 minutes, dropped after MAX_ATTEMPTS.

const { query } = require("../db");
const { getDriver, getControlMethod } = require("../../services/internet-control");
const { writeLog } = require("../../services/internet-status");
const { notifyUser, notifyParents } = require("../../services/push");

const MAX_ATTEMPTS = 5;
// A job 'active' this long with no change to its row is treated as abandoned.
const STUCK_JOB_MINUTES = 5;
// After switching, re-read the state a few times: HA and routers can lag.
const VERIFY_TRIES = 4;
const VERIFY_DELAY_MS = 1000;

const sleep = ms => new Promise(r => setTimeout(r, ms));

function notifyJobGaveUp(job) {
  notifyParents(query, "job_failed", {
    title: `⚠️ Couldn't switch the Wi-Fi for ${job.user}`,
    body: `Gave up after ${MAX_ATTEMPTS} tries. Check the Wi-Fi settings in MyChores.`,
    url: "/admin",
    tag: `job-${job.id}`,
  });
}

// Jobs stuck 'active' after a crash or restart.
async function recoverOrphanedJobs() {
  const [orphans] = await query(
    "SELECT id, user, task_type, attempts FROM Queue WHERE status = 'active' AND updated_at < datetime('now', '-' || ? || ' minutes')",
    [STUCK_JOB_MINUTES]
  );
  for (const job of orphans) {
    if ((job.attempts || 0) + 1 >= MAX_ATTEMPTS) {
      console.log(`Deleting orphaned job ${job.id} (${job.task_type} for ${job.user}) after max attempts`);
      notifyJobGaveUp(job);
      await query("DELETE FROM Queue WHERE id = ? AND status = 'active'", [job.id]);
      continue;
    }
    console.log(`Recovering job ${job.id} (${job.task_type} for ${job.user}): active for over ${STUCK_JOB_MINUTES} minutes`);
    await query("UPDATE Queue SET status = 'failed', attempts = attempts + 1, next_attempt_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'active'", [job.id]);
  }
}

// excludeIds stops a job that's still due from running twice in one drain.
async function getNextJob(excludeIds) {
  const [jobs] = await query(
    `SELECT * FROM Queue
     WHERE (status = 'pending' OR (status = 'failed' AND next_attempt_at IS NOT NULL AND next_attempt_at <= CURRENT_TIMESTAMP))
     ${excludeIds.length ? "AND id NOT IN (?)" : ""}
     ORDER BY status = 'failed', id ASC
     LIMIT 1`,
    excludeIds.length ? [excludeIds] : []
  );
  return jobs[0] || null;
}

// Re-read after claiming in case target_state changed.
async function claimJob(jobId) {
  const [result] = await query("UPDATE Queue SET status = 'active' WHERE id = ? AND status IN ('pending', 'failed')", [jobId]);
  if (!result.affectedRows) return null;
  const [rows] = await query("SELECT * FROM Queue WHERE id = ?", [jobId]);
  return rows[0] || null;
}

async function handleJobFailure(job) {
  if ((job.attempts || 0) + 1 >= MAX_ATTEMPTS) {
    console.log(`Deleting job ${job.id} after max attempts`);
    notifyJobGaveUp(job);
    await query("DELETE FROM Queue WHERE id = ?", [job.id]);
    return;
  }
  await query("UPDATE Queue SET status = 'failed', attempts = attempts + 1, next_attempt_at = datetime('now', '+2 minutes') WHERE id = ?", [job.id]);
}

async function setRecorded(userId, enabled) {
  await query("UPDATE Users SET Current_Internet_Status = ? WHERE user_id = ?", [enabled ? 1 : 0, userId]);
}

async function processInternetJob(job) {
  const [users] = await query("SELECT * FROM Users WHERE user_id = ? LIMIT 1", [job.user_id]);
  if (!users.length) {
    await query("DELETE FROM Queue WHERE id = ?", [job.id]);
    return;
  }
  const user = users[0];
  if (job.target_state === null || job.target_state === undefined) throw new Error(`Queue job ${job.id} has no target_state`);

  const requested = Number(job.target_state) === 1;
  const driver = getDriver(await getControlMethod(query));
  // Name the entities in the log entry.
  if (driver.entitiesFor) user.ha_entities = await driver.entitiesFor(query, user, driver.createRun());
  const base = { method: driver.id, job_id: job.id, ...driver.describe(user), requested_enabled: requested };

  if (!driver.switches) {
    await setRecorded(user.user_id, requested);
    await writeLog(query, user.user_id, { ...base, type: "tracked", changed: true });
    await query("DELETE FROM Queue WHERE id = ?", [job.id]);
    return;
  }

  const before = await driver.getState(query, user, driver.createRun());
  if (before.enabled === null) throw new Error(`Can't read Wi-Fi state for ${user.name}: ${before.reason}`);

  if (before.enabled === requested && !before.mixed) {
    await setRecorded(user.user_id, requested);
    await writeLog(query, user.user_id, { ...base, actual_before: before.enabled, actual_after: before.enabled, changed: false });
    await query("DELETE FROM Queue WHERE id = ?", [job.id]);
    console.log(`Job ${job.id}: ${user.name} was already ${requested ? "ON" : "OFF"}`);
    return;
  }

  await driver.setState(query, user, requested, driver.createRun());

  let after = null;
  for (let i = 0; i < VERIFY_TRIES; i++) {
    if (i) await sleep(VERIFY_DELAY_MS);
    const st = await driver.getState(query, user, driver.createRun());
    after = st.mixed ? null : st.enabled;
    if (after === requested) break;
  }

  if (after !== requested) {
    const error = `Verification failed: expected ${requested ? "ON" : "OFF"} but got ${after === null ? "unknown" : after ? "ON" : "OFF"}`;
    await writeLog(query, user.user_id, { ...base, actual_before: before.enabled, actual_after: after, changed: true, error }, false);
    throw new Error(`${error} for ${user.name}`);
  }

  await setRecorded(user.user_id, requested);
  await writeLog(query, user.user_id, { ...base, actual_before: before.enabled, actual_after: after, changed: true });
  await query("DELETE FROM Queue WHERE id = ?", [job.id]);
  console.log(`Job ${job.id}: ${user.name} Wi-Fi ${requested ? "ON" : "OFF"}`);

  if (requested) {
    notifyUser(query, user.user_id, "wifi_on", { title: "Your Wi-Fi is on! 🎉", body: "Nice work. Enjoy your time online.", url: "/dashboard", tag: "wifi" });
  }
}

async function processJob(job) {
  console.log(`Job ${job.id}: ${job.task_type} for ${job.user}`);
  try {
    if (job.task_type === "internet") return await processInternetJob(job);
    // Unknown (for example left over from an older version): drop it.
    console.log(`Dropping job ${job.id} with unknown task type ${job.task_type}`);
    await query("DELETE FROM Queue WHERE id = ?", [job.id]);
  } catch (error) {
    console.error(`Job ${job.id} failed:`, error.message);
    await handleJobFailure(job);
  }
}

let busy = false;
let again = false;

async function drainQueue() {
  if (busy) {
    again = true;
    return;
  }
  busy = true;
  try {
    do {
      again = false;
      await recoverOrphanedJobs();
      const processed = new Set();
      while (true) {
        const [active] = await query("SELECT id FROM Queue WHERE status = 'active' LIMIT 1");
        if (active.length) break;
        const next = await getNextJob([...processed]);
        if (!next) break;
        processed.add(next.id);
        const job = await claimJob(next.id);
        if (job) await processJob(job);
      }
    } while (again);
  } catch (err) {
    console.error("Queue loop error:", err.message);
  } finally {
    busy = false;
  }
}

module.exports = { drainQueue, MAX_ATTEMPTS };
