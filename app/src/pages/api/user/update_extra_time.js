import { withAuth } from "@/server/auth";
import { query } from "@/server/db";
import { hhmm } from "@/server/time";
import { reconcileUserById } from "@/services/internet-status";
import { logUserActivity } from "@/services/activity";
import { notifyUser } from "@/services/push";

// POST /api/user/update_extra_time { user_id, extra_time_end }  (parents)
export default withAuth(async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });
  const { user_id } = req.body || {};
  const raw = req.body?.extra_time_end;
  const until = raw ? new Date(raw) : null;
  if (!user_id || (raw && isNaN(until.getTime()))) return res.status(400).json({ error: "Missing or invalid fields." });
  const [result] = await query("UPDATE Users SET extra_time_end = ? WHERE user_id = ?", [until, user_id]);
  if (!result.affectedRows) return res.status(404).json({ error: "User not found." });
  res.status(200).json({ success: true });

  reconcileUserById(query, user_id, "extra time changed");
  const active = until && until > new Date();
  if (active) notifyUser(query, user_id, "extra_time", { title: "⏳ Extra time!", body: `You've got extra time until ${hhmm(until)}.`, url: "/dashboard", tag: "extra-time" });
  logUserActivity(query, user_id, "extra_time", active ? `extra time until ${hhmm(until)}` : "extra time removed");
}, { parent: true });
