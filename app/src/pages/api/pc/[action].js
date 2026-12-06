import { withAuth, canAccess, targetUser } from "@/server/auth";
import { query } from "@/server/db";
import * as pc from "@/services/pc";

const PARENT_ONLY = ["save", "remove", "test"];

// GET /api/pc/status?user_id=
// POST /api/pc/unlock|lock { user_id? }
// POST /api/pc/save|test { user_id, host, port?, vnc_password?, pin?, press_enter?, lock_keys?, lock_when_time_ends?, locked_sensor? }  (parents)
// POST /api/pc/remove { user_id }  (parents)
export default withAuth(async (req, res) => {
  const { action } = req.query;
  const get = req.method === "GET";
  if (get !== (action === "status")) return res.status(405).json({ error: "Method Not Allowed" });
  if (PARENT_ONLY.includes(action) && !req.session.isAdmin) return res.status(403).json({ error: "Parents only." });

  const userId = targetUser(req, get ? req.query.user_id : req.body?.user_id);
  if (!canAccess(req, userId)) return res.status(403).json({ error: "Not allowed." });
  res.setHeader("Cache-Control", "no-store");
  const [rows] = await query("SELECT * FROM Users WHERE user_id = ? LIMIT 1", [userId]);
  if (!rows.length) return res.status(404).json({ error: "User not found." });
  const user = rows[0];
  // A parent acting on a child's PC skips the rules.
  const by = req.session.isAdmin && req.session.uid !== user.user_id ? req.session.name : null;

  try {
    switch (action) {
      case "status": return res.status(200).json(await pc.status(query, user));
      case "unlock": return res.status(200).json(await pc.unlock(query, user, { by }));
      case "lock": return res.status(200).json(await pc.lock(query, user, { by }));
      case "save": return res.status(200).json({ success: true, pc: await pc.save(query, user.user_id, req.body || {}) });
      case "test": return res.status(200).json({ success: true, ...(await pc.test(query, user.user_id, req.body || {})) });
      case "remove":
        await pc.remove(query, user.user_id);
        return res.status(200).json({ success: true });
      default: return res.status(404).json({ error: "Not found." });
    }
  } catch (e) {
    if (e.status) return res.status(e.status).json({ error: e.message });
    throw e;
  }
});
