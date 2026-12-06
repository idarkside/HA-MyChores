// Minute check of every child (Wi-Fi, and locking PCs when time is up), plus "chores are open" notifications.

const { query } = require("../db");
const time = require("../time");
const { getDriver, getControlMethod } = require("../../services/internet-control");
const { reconcileUser, evaluateInternetStatus } = require("../../services/internet-status");
const { notifyUser } = require("../../services/push");
const { checkPublished } = require("../../services/ha-publish");
const { autoLock } = require("../../services/pc");

// Tells a child when a part of the day starts and they have chores left in it.
async function notifyPartsOfDayStarting() {
  try {
    const hhmm = time.hhmm();
    const [slots] = await query(
      `SELECT s.user_id, s.time_of_day, s.start_time, s.holiday_start_time, u.name, u.holiday_mode
       FROM InternetSchedules s JOIN Users u ON u.user_id = s.user_id
       WHERE s.day = ? AND u.is_admin = 0`,
      [time.weekday()]
    );

    for (const slot of slots) {
      const start = String((Number(slot.holiday_mode) ? slot.holiday_start_time : slot.start_time) || "").slice(0, 5);
      if (start !== hhmm) continue;

      const [chores] = await query(
        `SELECT c.chore_name FROM UserChores uc JOIN Chores c ON c.chore_id = uc.chore_id
         WHERE uc.user_id = ? AND c.time_of_day = ? AND uc.date_assigned = ? AND uc.is_done = 0`,
        [slot.user_id, slot.time_of_day, time.today()]
      );
      if (!chores.length) continue;

      const names = chores.map(c => c.chore_name);
      const list = names.length > 3 ? `${names.slice(0, 3).join(", ")} and ${names.length - 3} more` : names.join(", ");
      notifyUser(query, slot.user_id, "period_start", {
        title: `⏰ ${slot.time_of_day} chores are open`,
        body: `${chores.length} to do: ${list}`,
        url: "/dashboard",
        tag: `open-${String(slot.time_of_day).toLowerCase()}`,
      });
    }
  } catch (error) {
    console.error("Part-of-day notifications failed:", error.message);
  }
}

async function checkAllUsers() {
  const [users] = await query("SELECT * FROM Users WHERE is_admin = 0");
  const method = await getControlMethod(query);
  const run = getDriver(method).createRun();

  notifyPartsOfDayStarting();
  await checkPublished();

  await Promise.all(
    users.map(async user => {
      // A Wi-Fi problem mustn't stop the PC being locked.
      const rule = await reconcileUser(query, user, { method, run }).catch(error => {
        console.error(`Error checking ${user.name}:`, error.message);
        return null;
      });
      await autoLock(query, user, rule || (await evaluateInternetStatus(query, user)))
        .catch(error => console.error(`PC check for ${user.name} failed:`, error.message));
    })
  );
}

module.exports = { checkAllUsers };
