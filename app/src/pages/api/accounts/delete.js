import { withAuth } from "@/server/auth";
import { query } from "@/server/db";
import { removeUser } from "@/services/ha-publish";

// POST /api/accounts/delete { user_id }  (parents; not yourself)
export default withAuth(async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });
  const userId = Number(req.body?.user_id);
  if (!userId) return res.status(400).json({ error: "Missing user_id." });
  if (userId === req.session.uid) return res.status(409).json({ error: "You can't delete your own account." });
  const [[gone]] = await query("SELECT user_id, username, is_admin FROM Users WHERE user_id = ?", [userId]);
  for (const sql of [
    "DELETE FROM UserChores WHERE user_id = ?",
    "DELETE FROM Chores WHERE user_id = ?",
    "DELETE FROM InternetSchedules WHERE user_id = ?",
    "DELETE FROM Queue WHERE user_id = ?",
    "DELETE FROM PushSubscriptions WHERE user_id = ?",
    "DELETE FROM NotificationPrefs WHERE user_id = ?",
    "DELETE FROM UserPreferences WHERE user_id = ?",
    "DELETE FROM UserEntities WHERE user_id = ?",
    "DELETE FROM UserPcs WHERE user_id = ?",
  ]) await query(sql, [userId]);
  const [result] = await query("DELETE FROM Users WHERE user_id = ?", [userId]);
  if (gone && !Number(gone.is_admin)) removeUser(gone);
  return res.status(result.affectedRows ? 200 : 404).json({ success: !!result.affectedRows });
}, { parent: true });
