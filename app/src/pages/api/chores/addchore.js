import { withAuth } from "@/server/auth";
import { query } from "@/server/db";
import { generateTodaysChores } from "@/server/jobs/chore-generation";

const TODS = ["Morning", "Afternoon", "Evening"];
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

// POST /api/chores/addchore { chore_name, time_of_day, user_id, days: string[] | "'Monday, Tuesday'", is_holiday_required }  (parents)
export default withAuth(async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });
  const { chore_name, time_of_day, user_id, is_holiday_required } = req.body || {};
  const dayList = (Array.isArray(req.body?.days) ? req.body.days : String(req.body?.days || "").replace(/'/g, "").split(","))
    .map(d => String(d).trim()).filter(d => DAYS.includes(d));
  if (!chore_name || !TODS.includes(time_of_day) || !user_id || !dayList.length) return res.status(400).json({ error: "Missing required fields." });
  const [result] = await query(
    "INSERT INTO Chores (chore_name, time_of_day, user_id, days, is_holiday_required) VALUES (?, ?, ?, ?, ?)",
    [String(chore_name).trim().slice(0, 128), time_of_day, user_id, `'${dayList.join(", ")}'`, is_holiday_required ? 1 : 0]
  );
  // Show it today straight away if it's due today.
  generateTodaysChores().catch(() => {});
  return res.status(200).json({ success: true, chore_id: result.insertId });
}, { parent: true });
