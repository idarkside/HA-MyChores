import { withAuth } from "@/server/auth";
import { query } from "@/server/db";

// POST /api/chores/userchores { user_id } -> the child's chore list  (parents)
export default withAuth(async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });
  const { user_id } = req.body || {};
  if (!user_id) return res.status(400).json({ error: "Missing user_id." });
  const [rows] = await query("SELECT * FROM Chores WHERE user_id = ? ORDER BY CASE time_of_day WHEN 'Morning' THEN 1 WHEN 'Afternoon' THEN 2 WHEN 'Evening' THEN 3 ELSE 4 END, chore_name", [user_id]);
  return res.status(200).json(rows);
}, { parent: true });
