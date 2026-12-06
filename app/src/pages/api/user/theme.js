import { withAuth } from "@/server/auth";
import { query } from "@/server/db";

// GET/POST /api/user/theme { theme?, mode?, accent? }

const THEMES = ["n", "a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "k", "l", "m"];
const MODES = ["auto", "light", "dark"];
const validHex = v => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);

export default withAuth(async (req, res) => {
  const userId = req.session.uid;
  if (req.method === "GET") {
    const [rows] = await query("SELECT ui_theme, color_mode, primary_color FROM UserPreferences WHERE user_id = ? LIMIT 1", [userId]);
    const r = rows[0] || {};
    return res.status(200).json({
      theme: THEMES.includes(r.ui_theme) ? r.ui_theme : "n",
      mode: MODES.includes(r.color_mode) ? r.color_mode : "auto",
      // #000000 is the stored "no custom colour".
      accent: validHex(r.primary_color) && r.primary_color !== "#000000" ? r.primary_color : null,
    });
  }
  if (req.method === "POST") {
    const { theme, mode, accent } = req.body || {};
    if (theme !== undefined && !THEMES.includes(theme)) return res.status(400).json({ error: "Unknown theme." });
    if (mode !== undefined && !MODES.includes(mode)) return res.status(400).json({ error: "Unknown mode." });
    if (accent !== undefined && accent !== null && !validHex(accent)) return res.status(400).json({ error: "Accent must be #rrggbb or null." });
    const sets = [], vals = [];
    if (theme !== undefined) { sets.push("ui_theme = ?"); vals.push(theme); }
    if (mode !== undefined) { sets.push("color_mode = ?"); vals.push(mode); }
    if (accent !== undefined) { sets.push("primary_color = ?"); vals.push(accent || "#000000"); }
    if (!sets.length) return res.status(400).json({ error: "Nothing to update." });
    await query("INSERT OR IGNORE INTO UserPreferences (user_id) VALUES (?)", [userId]);
    await query(`UPDATE UserPreferences SET ${sets.join(", ")} WHERE user_id = ?`, [...vals, userId]);
    return res.status(200).json({ success: true });
  }
  return res.status(405).json({ error: "Method Not Allowed" });
});
