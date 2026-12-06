import { withAuth, canAccess, targetUser } from "@/server/auth";
import { query } from "@/server/db";

// POST /api/InternetSchedules/lookupuserschedules { user_id? } -> the whole week
export default withAuth(async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });
  const userId = targetUser(req, req.body?.user_id);
  if (!canAccess(req, userId)) return res.status(403).json({ error: "Not allowed." });
  const [rows] = await query("SELECT * FROM InternetSchedules WHERE user_id = ?", [userId]);
  return res.status(200).json(rows);
});
