import bcrypt from "bcryptjs";
import { withAuth, canAccess, targetUser } from "@/server/auth";
import { query } from "@/server/db";
import { passwordProblem } from "@/server/users";

// POST /api/accounts/change-password { new_password, user_id? }
export default withAuth(async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });
  const { new_password } = req.body || {};
  const userId = targetUser(req, req.body?.user_id);
  if (!canAccess(req, userId)) return res.status(403).json({ error: "Not allowed." });
  const [[target]] = await query("SELECT is_admin FROM Users WHERE user_id = ? LIMIT 1", [userId]);
  if (!target) return res.status(404).json({ error: "User not found." });
  const problem = passwordProblem(new_password, Number(target.is_admin) === 1);
  if (problem) return res.status(400).json({ error: problem });
  const hash = await bcrypt.hash(String(new_password), 10);
  const [result] = await query("UPDATE Users SET password = ? WHERE user_id = ?", [hash, userId]);
  if (!result.affectedRows) return res.status(404).json({ error: "User not found." });
  return res.status(200).json({ success: true });
});
