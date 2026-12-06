import { withAuth } from "@/server/auth";
import { getWlansCached, isConfigured } from "@/services/unifi-wifi";

// GET /api/unifi/wlans -> [{ id, name, enabled, hidden }]  (parents)
export default withAuth(async (req, res) => {
  if (req.method !== "GET") return res.status(405).json({ error: "Method Not Allowed" });
  if (!isConfigured()) return res.status(200).json([]);
  try {
    const { data } = await getWlansCached();
    return res.status(200).json(data.map(w => ({ id: w._id, name: w.name, enabled: Boolean(w.enabled), hidden: Boolean(w.hide_ssid) })));
  } catch (error) {
    console.error("UniFi WLAN lookup failed:", error.message);
    return res.status(502).json({ error: "Couldn't reach UniFi." });
  }
}, { parent: true });
