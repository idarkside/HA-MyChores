import { withAuth } from "@/server/auth";
import { query } from "@/server/db";

// GET /api/admin/activity?limit=20  (parents)

function describeInternet(row) {
  let d = {};
  try { d = typeof row.data === "string" ? JSON.parse(row.data) : row.data || {}; } catch { d = {}; }
  const want = d.requested_enabled ?? d.expected_enabled;
  if (d.type === "reconciliation") return `Wi-Fi record synced (${d.actual_enabled ? "on" : "off"})`;
  if (d.type === "tracked") return `Wi-Fi earned: ${want ? "yes" : "no"} (tracking only)`;
  if (d.error) return `Couldn't turn Wi-Fi ${want ? "on" : "off"}`;
  if (d.changed === false) return `Wi-Fi already ${want ? "on" : "off"}`;
  return `Wi-Fi turned ${want ? "on" : "off"}`;
}

export default withAuth(async (req, res) => {
  if (req.method !== "GET") return res.status(405).json({ error: "Method Not Allowed" });
  const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
  const [[acts], [inet]] = await Promise.all([
    query("SELECT a.created_at AS at, a.user_id, u.name, a.kind, a.text FROM ActivityLog a LEFT JOIN Users u ON u.user_id = a.user_id ORDER BY a.created_at DESC LIMIT ?", [limit]),
    query("SELECT l.datetime AS at, l.user_id, u.name, l.data, l.status FROM internet_automation_logs l LEFT JOIN Users u ON u.user_id = l.user_id ORDER BY l.datetime DESC LIMIT ?", [limit]),
  ]);
  const rows = [
    ...acts.map(r => ({ at: r.at, user_id: r.user_id, name: r.name, kind: r.kind, text: r.text, ok: true })),
    ...inet.map(r => ({ at: r.at, user_id: r.user_id, name: r.name, kind: "wifi", text: `${r.name ?? "Someone"} · ${describeInternet(r)}`, ok: Number(r.status) === 1 })),
  ]
    .filter(r => r.at)
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
    .slice(0, limit);
  return res.status(200).json(rows);
}, { parent: true });
