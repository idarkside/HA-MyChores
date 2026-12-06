import { withAuth } from "@/server/auth";
import { createUser } from "@/server/users";
import { logUserActivity } from "@/services/activity";
import { query } from "@/server/db";

// POST /api/accounts/create { name, username, password, is_admin? }  (parents)
export default withAuth(async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });
  const { name, username, password, is_admin, dob } = req.body || {};
  try {
    const id = await createUser({ name, username, password, isAdmin: !!is_admin, dob: dob ? String(dob).slice(0, 10) : null });
    logUserActivity(query, id, "account", is_admin ? "parent account created" : "account created");
    return res.status(200).json({ success: true, user_id: id });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    throw error;
  }
}, { parent: true });
