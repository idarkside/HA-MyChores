import { withAuth } from "@/server/auth";
import { query } from "@/server/db";

export default withAuth(async (req, res) => {
  if (req.method !== "GET") return res.status(405).json({ error: "Method Not Allowed" });
  const [rows] = await query("SELECT * FROM Queue ORDER BY created_at DESC");
  return res.status(200).json({ queue: rows });
}, { parent: true });
