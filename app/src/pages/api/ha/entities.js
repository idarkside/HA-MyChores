import { withAuth } from "@/server/auth";
import { isConfigured, listSwitchableEntities, SWITCHABLE_DOMAINS } from "@/services/homeassistant";

// GET /api/ha/entities  (parents)
export default withAuth(async (req, res) => {
  if (req.method !== "GET") return res.status(405).json({ error: "Method Not Allowed" });
  res.setHeader("Cache-Control", "no-store");
  if (!isConfigured()) return res.status(200).json({ configured: false, domains: SWITCHABLE_DOMAINS, entities: [] });
  try {
    return res.status(200).json({ configured: true, domains: SWITCHABLE_DOMAINS, entities: await listSwitchableEntities() });
  } catch (error) {
    console.error("Home Assistant entity list failed:", error.message);
    return res.status(502).json({ configured: true, error: error.message });
  }
}, { parent: true });
