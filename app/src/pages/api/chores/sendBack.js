import { withAuth } from "@/server/auth";
import { query } from "@/server/db";
import { reconcileUserById } from "@/services/internet-status";
import { logChoreActivity } from "@/services/activity";
import { notifyUser } from "@/services/push";
import { choreEvent } from "@/services/ha-publish";

// POST /api/chores/sendBack { user_chore_id }  (parents)
export default withAuth(async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });
  const id = req.body?.user_chore_id;
  if (!id) return res.status(400).json({ error: "Missing user_chore_id." });
  const [result] = await query("UPDATE UserChores SET is_done = 0, is_confirmed = 0 WHERE user_chore_id = ?", [id]);
  if (!result.affectedRows) return res.status(404).json({ error: "Chore not found." });
  res.status(200).json({ success: true });

  logChoreActivity(query, id, "sent_back", "chore sent back:");
  choreEvent(query, id, "sent_back", req.session);
  const [rows] = await query(
    "SELECT uc.user_id, c.chore_name FROM UserChores uc JOIN Chores c ON c.chore_id = uc.chore_id WHERE uc.user_chore_id = ?",
    [id]
  );
  if (rows[0]) {
    reconcileUserById(query, rows[0].user_id, "chore sent back");
    notifyUser(query, rows[0].user_id, "sent_back", {
      title: "🧹 Chore sent back",
      body: `${rows[0].chore_name} needs doing again.`,
      url: "/dashboard",
      tag: `sent-back-${id}`,
    });
  }
}, { parent: true });
