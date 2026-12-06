import { withAuth, canAccess } from "@/server/auth";
import { query } from "@/server/db";
import { reconcileUserById } from "@/services/internet-status";
import { logChoreActivity } from "@/services/activity";
import { notifyParents } from "@/services/push";
import { choreEvent } from "@/services/ha-publish";

// POST /api/chores/updatesinglecuserchore { user_chore_id, is_done? }  (toggles without is_done)
export default withAuth(async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });
  const id = req.body?.user_chore_id;
  if (!id) return res.status(400).json({ error: "Missing user_chore_id." });
  const [rows] = await query("SELECT user_id, is_done FROM UserChores WHERE user_chore_id = ?", [id]);
  if (!rows.length) return res.status(404).json({ error: "Chore not found." });
  if (!canAccess(req, rows[0].user_id)) return res.status(403).json({ error: "Not your chore." });

  const done = req.body?.is_done === undefined ? !Number(rows[0].is_done) : !!req.body.is_done;
  await query(
    "UPDATE UserChores SET is_done = ?, is_confirmed = CASE WHEN ? THEN is_confirmed ELSE 0 END, date_updated = ? WHERE user_chore_id = ?",
    [done ? 1 : 0, done ? 1 : 0, new Date(), id]
  );
  res.status(200).json({ success: true, is_done: done });

  reconcileUserById(query, rows[0].user_id, "chore ticked");
  logChoreActivity(query, id);
  choreEvent(query, id, done ? "ticked" : "unticked", req.session);
  if (done) notifyIfPartDone(id);
});

// Tell parents when a whole part of the day is done.
async function notifyIfPartDone(userChoreId) {
  try {
    const [rows] = await query(
      `SELECT uc.user_id, uc.is_done, uc.date_assigned, c.time_of_day, u.name
       FROM UserChores uc JOIN Chores c ON c.chore_id = uc.chore_id JOIN Users u ON u.user_id = uc.user_id
       WHERE uc.user_chore_id = ?`,
      [userChoreId]
    );
    const r = rows[0];
    if (!r || !Number(r.is_done)) return;
    const [part] = await query(
      `SELECT uc.is_done, uc.is_confirmed FROM UserChores uc JOIN Chores c ON c.chore_id = uc.chore_id
       WHERE uc.user_id = ? AND c.time_of_day = ? AND uc.date_assigned = ?`,
      [r.user_id, r.time_of_day, r.date_assigned]
    );
    if (!part.length || part.some(p => !Number(p.is_done))) return;
    const toCheck = part.filter(p => !Number(p.is_confirmed)).length;
    if (!toCheck) return;
    await notifyParents(query, "to_check", {
      title: `✅ ${r.name} finished ${String(r.time_of_day).toLowerCase()} chores`,
      body: `${toCheck} chore${toCheck === 1 ? "" : "s"} to check.`,
      url: "/admin",
      tag: `to-check-${r.user_id}-${String(r.time_of_day).toLowerCase()}`,
    });
  } catch (error) {
    console.error("Part-done notification failed:", error.message);
  }
}
