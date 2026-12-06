import { withAuth, canAccess, targetUser } from "@/server/auth";
import { query } from "@/server/db";
import { today } from "@/server/time";

// POST /api/chores/singleuserchores { user_id?, date? } -> that day's chores (default: today, household time)
export default withAuth(async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });
  const userId = targetUser(req, req.body?.user_id);
  if (!canAccess(req, userId)) return res.status(403).json({ error: "Not allowed." });
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(req.body?.date || "")) ? req.body.date : today();
  const [rows] = await query(
    `SELECT a.user_chore_id, b.time_of_day, b.chore_name, b.days, a.is_done, a.is_confirmed, a.date_assigned, a.date_updated
     FROM UserChores AS a JOIN Chores AS b ON a.chore_id = b.chore_id
     WHERE a.date_assigned = ? AND a.user_id = ?
     ORDER BY CASE b.time_of_day WHEN 'Morning' THEN 1 WHEN 'Afternoon' THEN 2 WHEN 'Evening' THEN 3 ELSE 4 END, a.user_chore_id`,
    [date, userId]
  );
  return res.status(200).json(rows);
});
