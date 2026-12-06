import { withAuth } from "@/server/auth";
import { query } from "@/server/db";
import { reconcileUserById } from "@/services/internet-status";
import { logChoreActivity } from "@/services/activity";
import { choreEvent } from "@/services/ha-publish";

// POST /api/chores/updateChoreConfirmation { user_chore_id, is_confirmed }  (parents)
export default withAuth(async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });
  const { user_chore_id, is_confirmed } = req.body || {};
  if (!user_chore_id || is_confirmed === undefined) return res.status(400).json({ error: "Missing required fields." });
  const [rows] = await query("SELECT user_id FROM UserChores WHERE user_chore_id = ?", [user_chore_id]);
  if (!rows.length) return res.status(404).json({ error: "Chore not found." });
  await query("UPDATE UserChores SET is_confirmed = ? WHERE user_chore_id = ?", [is_confirmed ? 1 : 0, user_chore_id]);
  res.status(200).json({ success: true });
  reconcileUserById(query, rows[0].user_id, "chore confirmation changed");
  logChoreActivity(query, user_chore_id, is_confirmed ? "confirmed" : "unconfirmed", is_confirmed ? "confirmed" : "unconfirmed");
  if (is_confirmed) choreEvent(query, user_chore_id, "confirmed", req.session);
}, { parent: true });
