import { withAuth } from "@/server/auth";
import { query } from "@/server/db";
import { reconcileUserById } from "@/services/internet-status";

const FIELDS = ["start_time", "end_time", "holiday_start_time", "holiday_end_time"];
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const TODS = ["Morning", "Afternoon", "Evening"];

// POST /api/InternetSchedules/updateuserschedule { user_id, day, time_of_day, field, value: "HH:MM" }  (parents)
export default withAuth(async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });
  const { user_id, day, time_of_day, field, value } = req.body || {};
  if (!user_id || !DAYS.includes(day) || !TODS.includes(time_of_day) || !FIELDS.includes(field)) {
    return res.status(400).json({ error: "Missing or invalid fields." });
  }
  if (!/^\d{2}:\d{2}(:\d{2})?$/.test(String(value))) return res.status(400).json({ error: "Times look like 07:30." });
  const time = String(value).length === 5 ? `${value}:00` : String(value);
  const [result] = await query(`UPDATE InternetSchedules SET ${field} = ? WHERE user_id = ? AND day = ? AND time_of_day = ?`, [time, user_id, day, time_of_day]);
  if (!result.affectedRows) {
    // No row yet for this slot: create it with this time everywhere, then the parent adjusts.
    await query(
      `INSERT OR IGNORE INTO InternetSchedules (user_id, day, time_of_day, start_time, end_time, holiday_start_time, holiday_end_time)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [user_id, day, time_of_day, time, time, time, time]
    );
  }
  res.status(200).json({ success: true });
  reconcileUserById(query, user_id, "schedule changed");
}, { parent: true });
