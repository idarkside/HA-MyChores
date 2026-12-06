import { withAuth } from "@/server/auth";
import { query } from "@/server/db";
import { reconcileUserById } from "@/services/internet-status";
import { logUserActivity } from "@/services/activity";
import { generateTodaysChores } from "@/server/jobs/chore-generation";

// POST /api/user/set_holiday_mode { user_id, holiday_mode }  (parents)
export default withAuth(async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });
  const { user_id, holiday_mode } = req.body || {};
  if (!user_id || holiday_mode === undefined) return res.status(400).json({ error: "Missing required fields." });
  const [result] = await query("UPDATE Users SET holiday_mode = ? WHERE user_id = ?", [holiday_mode ? 1 : 0, user_id]);
  if (!result.affectedRows) return res.status(404).json({ error: "User not found." });
  res.status(200).json({ success: true });
  if (!holiday_mode) await generateTodaysChores().catch(() => {});
  reconcileUserById(query, user_id, "holiday mode changed");
  logUserActivity(query, user_id, "holiday", holiday_mode ? "holiday hours on" : "holiday hours off");
}, { parent: true });
