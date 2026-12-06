// Household time helpers. process.env.TZ is set to the household timezone at startup.

const { DateTime } = require("luxon");

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function timeZone() {
  return process.env.TZ || Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

/** Apply a timezone to the whole process. Ignores invalid names. */
function setTimeZone(tz) {
  if (!tz || !DateTime.now().setZone(tz).isValid) return false;
  if (process.env.TZ !== tz) {
    process.env.TZ = tz;
    console.log(`Timezone: ${tz}`);
  }
  return true;
}

const now = () => DateTime.now().setZone(timeZone());
/** Today's date in household time, YYYY-MM-DD. */
const today = () => now().toFormat("yyyy-MM-dd");
/** Today's weekday name in English ("Monday"), as stored in Chores.days and InternetSchedules.day. */
const weekday = () => now().setLocale("en").toFormat("cccc");
/** "HH:mm" in household time. */
const hhmm = (d = new Date()) => DateTime.fromJSDate(new Date(d)).setZone(timeZone()).toFormat("HH:mm");
/** A wall-clock time today ("07:30:00") as a Date. */
const atToday = time => DateTime.fromISO(`${today()}T${String(time)}`, { zone: timeZone() }).toJSDate();

module.exports = { DAYS, timeZone, setTimeZone, now, today, weekday, hhmm, atToday };
