import { withAuth } from "@/server/auth";
import { query } from "@/server/db";
import { reconcileUserById } from "@/services/internet-status";
import { logUserActivity } from "@/services/activity";

// POST /api/user/set_override { user_id, override }  (parents)
export default withAuth(async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });
  const { user_id, override } = req.body || {};
  if (!user_id || override === undefined) return res.status(400).json({ error: "Missing required fields." });
  const [result] = await query("UPDATE Users SET override = ? WHERE user_id = ?", [override ? 1 : 0, user_id]);
  if (!result.affectedRows) return res.status(404).json({ error: "User not found." });
  res.status(200).json({ success: true });
  reconcileUserById(query, user_id, "override changed");
  logUserActivity(query, user_id, "override", override ? "override on (Wi-Fi always on)" : "override off");
}, { parent: true });
