import { withAuth, canAccess, targetUser } from "@/server/auth";
import { query } from "@/server/db";
import { getDriver, getControlMethod } from "@/services/internet-control";

// GET /api/wifi/status?user_id=  source is "live" when read from HA/UniFi just now.
export default withAuth(async (req, res) => {
  if (req.method !== "GET") return res.status(405).json({ error: "Method Not Allowed" });
  const userId = targetUser(req, req.query.user_id);
  if (!canAccess(req, userId)) return res.status(403).json({ error: "Not allowed." });
  res.setHeader("Cache-Control", "no-store");

  const [[users], [queued]] = await Promise.all([
    query("SELECT * FROM Users WHERE user_id = ? LIMIT 1", [userId]),
    query("SELECT 1 FROM Queue WHERE user_id = ? AND task_type = 'internet' AND status IN ('pending', 'active', 'failed') LIMIT 1", [userId]),
  ]);
  if (!users.length) return res.status(404).json({ error: "User not found." });
  const user = users[0];
  const method = await getControlMethod(query);
  const driver = getDriver(method);
  const fallback = {
    enabled: Number(user.Current_Internet_Status) === 1,
    source: "mychores",
    method,
    pending: queued.length > 0,
    // Shown on the child's dashboard, so it stays current while the page is open.
    holiday_mode: Number(user.holiday_mode) === 1,
    extra_time_end: user.extra_time_end,
  };

  if (!driver.switches) return res.status(200).json(fallback);
  // Polling screens share a short-lived copy of HA's states.
  const run = driver.createRun({ cached: true });
  if (!(await driver.hasTarget(user, query, run))) return res.status(200).json({ ...fallback, reason: "nothing assigned" });
  const state = await driver.getState(query, user, run).catch(e => ({ enabled: null, reason: e.message }));
  if (state.enabled === null) return res.status(200).json({ ...fallback, reason: state.reason, detail: state.detail });
  return res.status(200).json({ ...fallback, enabled: state.enabled, mixed: !!state.mixed, source: "live", detail: state.detail });
});
