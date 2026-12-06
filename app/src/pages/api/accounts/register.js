import { getFlag } from "@/server/settings";
import { createUser } from "@/server/users";

// POST /api/accounts/register { username, password }  (only when sign-ups are on)
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });
  try {
    if (!(await getFlag("Registration"))) return res.status(403).json({ error: "Sign-ups are turned off." });
    const { username, password } = req.body || {};
    const id = await createUser({ username, password });
    return res.status(200).json({ success: true, user_id: id });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error("Registration failed:", error);
    return res.status(500).json({ error: "Couldn't create the account." });
  }
}
