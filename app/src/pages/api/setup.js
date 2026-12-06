import { query } from "@/server/db";
import { createSession } from "@/server/auth";
import { publicUser } from "@/server/users";
import { runSetup } from "@/server/setup";
import { timeZone } from "@/server/time";

// POST /api/setup { household, name, username, password }  (first run only)
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });
  const { household, name, username, password } = req.body || {};
  try {
    const id = await runSetup({ household, name, username, password });
    const [rows] = await query("SELECT * FROM Users WHERE user_id = ?", [id]);
    await createSession(res, req, rows[0]);
    return res.status(200).json({ user: publicUser(rows[0]), timeZone: timeZone() });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error("Setup failed:", error);
    return res.status(500).json({ error: "Couldn't finish setup. Check the add-on log." });
  }
}
