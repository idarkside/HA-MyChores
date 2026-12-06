import { withAuth } from "@/server/auth";
import { query } from "@/server/db";

// POST /api/accounts/adminchange { user_id, status }  (parents)
export default withAuth(async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });
  const { user_id, status } = req.body || {};
  if (!user_id || status === undefined) return res.status(400).json({ error: "Missing user_id or status." });
  if (!status) {
    const [admins] = await query("SELECT user_id FROM Users WHERE is_admin = 1");
    if (admins.length <= 1 && admins.some(a => a.user_id === Number(user_id))) {
      return res.status(409).json({ error: "There must be at least one parent account." });
    }
  }
  const [result] = await query("UPDATE Users SET is_admin = ? WHERE user_id = ?", [status ? 1 : 0, user_id]);
  return res.status(result.affectedRows ? 200 : 404).json({ success: !!result.affectedRows });
}, { parent: true });
