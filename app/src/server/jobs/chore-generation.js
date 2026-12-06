// Creates today's chore rows. Safe to run every minute.

const { query } = require("../db");
const time = require("../time");

async function generateTodaysChores() {
  const today = time.today();
  const [result] = await query(
    `INSERT IGNORE INTO UserChores (user_id, chore_id, is_done, is_confirmed, date_assigned)
     SELECT c.user_id, c.chore_id, 0, 0, ?
     FROM Chores c JOIN Users u ON u.user_id = c.user_id
     WHERE c.is_enabled = 1
       AND c.days LIKE CONCAT('%', ?, '%')
       AND (u.holiday_mode = 0 OR c.is_holiday_required = 1)`,
    [today, time.weekday()]
  );
  if (result.affectedRows) console.log(`Created ${result.affectedRows} chore(s) for ${today}`);
  return result.affectedRows;
}

module.exports = { generateTodaysChores };
