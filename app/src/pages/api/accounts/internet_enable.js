import { withAuth } from "@/server/auth";
import { query } from "@/server/db";
import { reconcileUserById } from "@/services/internet-status";
import { logUserActivity } from "@/services/activity";

// POST /api/accounts/internet_enable { id, internet_Enabled }  (parents, false = grounded)
export default withAuth(async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });
  const { internet_Enabled, id } = req.body || {};
  if (!id || internet_Enabled === undefined) return res.status(400).json({ error: "Missing id or internet_Enabled." });
  const [result] = await query("UPDATE Users SET internet_Enabled = ?, grounded = ? WHERE user_id = ?", [internet_Enabled ? 1 : 0, internet_Enabled ? 0 : 1, id]);
  if (!result.affectedRows) return res.status(404).json({ error: "User not found." });
  res.status(200).json({ success: true });
  reconcileUserById(query, id, internet_Enabled ? "ungrounded" : "grounded");
  logUserActivity(query, id, "grounded", internet_Enabled ? "no longer grounded" : "grounded");
}, { parent: true });
