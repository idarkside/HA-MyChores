import bcrypt from "bcryptjs";
import { withAuth, canAccess, targetUser } from "@/server/auth";
import { query } from "@/server/db";

// POST /api/accounts/change-password { new_password, user_id? }
export default withAuth(async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });
  const { new_password } = req.body || {};
  const userId = targetUser(req, req.body?.user_id);
  if (!new_password || String(new_password).length < 4) return res.status(400).json({ error: "Passwords need at least 4 characters." });
  if (!canAccess(req, userId)) return res.status(403).json({ error: "Not allowed." });
  const hash = await bcrypt.hash(String(new_password), 10);
  const [result] = await query("UPDATE Users SET password = ? WHERE user_id = ?", [hash, userId]);
  if (!result.affectedRows) return res.status(404).json({ error: "User not found." });
  return res.status(200).json({ success: true });
});
