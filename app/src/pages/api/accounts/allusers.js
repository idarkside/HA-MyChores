import { withAuth } from "@/server/auth";
import { query } from "@/server/db";
import { publicUser, entitiesByUser } from "@/server/users";
import { summariesByUser } from "@/services/pc";

// GET /api/accounts/allusers -> every account (no password hashes)  (parents)
export default withAuth(async (req, res) => {
  if (req.method !== "GET") return res.status(405).json({ error: "Method Not Allowed" });
  const [[rows], entities, vacuum, robots, pcs] = await Promise.all([query("SELECT * FROM Users ORDER BY is_admin ASC, name ASC"), entitiesByUser(), entitiesByUser("vacuum"), entitiesByUser("robot"), summariesByUser(query)]);
  return res.status(200).json(rows.map(r => publicUser(r, entities[r.user_id], vacuum[r.user_id], pcs[r.user_id] || null, robots[r.user_id])));
}, { parent: true });
