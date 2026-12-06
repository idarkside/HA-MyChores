// Every 3s: drain the queue. Every minute: create today's chores and re-check everyone.

const cron = require("node-cron");
const { ready } = require("../db");
const { drainQueue } = require("./queue");
const { checkAllUsers } = require("./access-check");
const { generateTodaysChores } = require("./chore-generation");

async function minuteTick() {
  try {
    await generateTodaysChores();
  } catch (e) {
    console.error("Chore generation failed:", e.message);
  }
  try {
    await checkAllUsers();
  } catch (e) {
    console.error("Access check failed:", e.message);
  }
}

async function startJobs() {
  const g = globalThis;
  if (g.__mychoresJobs) return;
  g.__mychoresJobs = true;

  // Wait for the database (the MariaDB add-on may still be starting).
  for (let attempt = 1; ; attempt++) {
    try {
      await ready();
      break;
    } catch (e) {
      const wait = Math.min(30, attempt * 3);
      console.error(`Database not ready (${e.code || e.message}); retrying in ${wait}s`);
      await new Promise(r => setTimeout(r, wait * 1000));
    }
  }

  g.__mychoresKickQueue = drainQueue;
  cron.schedule("*/3 * * * * *", drainQueue);
  cron.schedule("* * * * *", minuteTick);
  minuteTick();
  console.log("Background jobs running");
}

module.exports = { startJobs };
