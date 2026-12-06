import { withAuth } from "@/server/auth";
import { query } from "@/server/db";
import { today } from "@/server/time";
import { reconcileUserById } from "@/services/internet-status";
import { logUserActivity } from "@/services/activity";
import { choreEvent } from "@/services/ha-publish";

// POST /api/chores/confirmAllChores { user_id }: confirm every ticked chore today  (parents)
export default withAuth(async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });
  const { user_id } = req.body || {};
  if (!user_id) return res.status(400).json({ error: "Missing user_id." });
  const [waiting] = await query(
    "SELECT user_chore_id FROM UserChores WHERE user_id = ? AND date_assigned = ? AND is_done = 1 AND is_confirmed = 0",
    [user_id, today()]
  );
  const ids = waiting.map(r => r.user_chore_id);
  const [result] = ids.length
    ? await query("UPDATE UserChores SET is_confirmed = 1 WHERE user_chore_id IN (?) AND is_done = 1 AND is_confirmed = 0", [ids])
    : [{ affectedRows: 0 }];
  res.status(200).json({ success: true, updated: result.affectedRows });
  reconcileUserById(query, user_id, "all chores confirmed");
  if (result.affectedRows) logUserActivity(query, user_id, "confirmed", `all chores confirmed (${result.affectedRows})`);
  for (const id of ids) await choreEvent(query, id, "confirmed", req.session);
}, { parent: true });
