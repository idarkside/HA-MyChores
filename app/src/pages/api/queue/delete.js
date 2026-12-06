import { withAuth } from "@/server/auth";
import { query } from "@/server/db";

// DELETE /api/queue/delete { queue_id }  (parents; jobs that are running can't be cancelled)
export default withAuth(async (req, res) => {
  if (req.method !== "DELETE" && req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });
  const id = req.body?.queue_id;
  if (!id) return res.status(400).json({ error: "Missing queue_id." });
  const [result] = await query("DELETE FROM Queue WHERE id = ? AND status <> 'active'", [id]);
  return res.status(result.affectedRows ? 200 : 409).json({ success: !!result.affectedRows });
}, { parent: true });
