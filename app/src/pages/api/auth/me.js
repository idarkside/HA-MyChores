import { query } from "@/server/db";
import { getSession } from "@/server/auth";
import { timeZone } from "@/server/time";
import { publicUser } from "@/server/users";

// GET /api/auth/me -> { user, timeZone } for the signed-in user, 401 otherwise
export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method Not Allowed" });
  res.setHeader("Cache-Control", "no-store");
  try {
    const session = await getSession(req);
    if (!session) return res.status(401).json({ error: "Not logged in." });
    const [rows] = await query("SELECT * FROM Users WHERE user_id = ? LIMIT 1", [session.uid]);
    return res.status(200).json({ user: publicUser(rows[0]), timeZone: timeZone() });
  } catch (error) {
    console.error("Session lookup failed:", error);
    return res.status(500).json({ error: "Couldn't check your session." });
  }
}
