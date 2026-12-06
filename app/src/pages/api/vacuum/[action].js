import { withAuth, canAccess, targetUser } from "@/server/auth";
import { query } from "@/server/db";
import { status, start } from "@/services/vacuum";

// GET /api/vacuum/status?user_id=   POST /api/vacuum/start { user_id? }
export default withAuth(async (req, res) => {
  const { action } = req.query;
  const userId = targetUser(req, req.method === "GET" ? req.query.user_id : req.body?.user_id);
  if (!canAccess(req, userId)) return res.status(403).json({ error: "Not allowed." });
  res.setHeader("Cache-Control", "no-store");
  const [rows] = await query("SELECT * FROM Users WHERE user_id = ? LIMIT 1", [userId]);
  if (!rows.length) return res.status(404).json({ error: "User not found." });

  if (action === "status" && req.method === "GET") {
    try {
      return res.status(200).json(await status(query, rows[0]));
    } catch (e) {
      console.error("Vacuum status failed:", e.message);
      return res.status(502).json({ error: "Couldn't reach Home Assistant." });
    }
  }
  if (action === "start" && req.method === "POST") {
    try {
      return res.status(200).json({ success: true, ...(await start(query, rows[0])) });
    } catch (e) {
      if (e.status && e.status < 500 && !e.name?.startsWith("HA")) return res.status(e.status).json({ error: e.message, state: e.state });
      console.error("Vacuum start failed:", e.message);
      return res.status(502).json({ error: "Couldn't start the vacuum. Try again in a minute." });
    }
  }
  return res.status(405).json({ error: "Method Not Allowed" });
});
