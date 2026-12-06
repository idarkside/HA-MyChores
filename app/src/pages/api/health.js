import { getPool } from "@/server/db";

// GET /api/health. Always 200 while the server is up; db says if the database is.
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  let db = false;
  try {
    await Promise.race([getPool().query("SELECT 1"), new Promise((_, no) => setTimeout(() => no(new Error("timeout")), 2000))]);
    db = true;
  } catch { /* reported below */ }
  res.status(200).json({ ok: true, db });
}
