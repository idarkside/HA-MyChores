import { withAuth } from "@/server/auth";
import { query } from "@/server/db";

export default withAuth(async (req, res) => {
  if (req.method !== "GET") return res.status(405).json({ error: "Method Not Allowed" });
  const [rows] = await query("SELECT user_id, name, Current_Internet_Status, extra_time_end FROM Users WHERE is_admin = 0");
  return res.status(200).json(rows);
}, { parent: true });
