import { withAuth } from "@/server/auth";
import { query } from "@/server/db";
import { today } from "@/server/time";
import { reconcileUserById } from "@/services/internet-status";

// DELETE /api/chores/deletechore { chore_id }  (parents)
export default withAuth(async (req, res) => {
  if (req.method !== "DELETE" && req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });
  const choreId = req.body?.chore_id;
  if (!choreId) return res.status(400).json({ error: "Missing chore_id." });
  const [rows] = await query("SELECT user_id FROM Chores WHERE chore_id = ?", [choreId]);
  if (!rows.length) return res.status(404).json({ error: "Chore not found." });
  // Today's copy goes too (it would otherwise still count toward Wi-Fi); past days stay as history.
  await query("DELETE FROM UserChores WHERE chore_id = ? AND date_assigned >= ?", [choreId, today()]);
  await query("DELETE FROM Chores WHERE chore_id = ?", [choreId]);
  res.status(200).json({ success: true });
  reconcileUserById(query, rows[0].user_id, "chore deleted");
}, { parent: true });
