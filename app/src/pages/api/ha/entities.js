import { withAuth } from "@/server/auth";
import { isConfigured, listSwitchableEntities, SWITCHABLE_DOMAINS } from "@/services/homeassistant";
import { ROOM_PICK_DOMAINS, VACUUM_DOMAINS } from "@/services/vacuum";
import { SENSOR_DOMAINS } from "@/services/pc";

const LISTS = { wifi: SWITCHABLE_DOMAINS, room: ROOM_PICK_DOMAINS, vacuum: VACUUM_DOMAINS, pc_locked: SENSOR_DOMAINS };

// GET /api/ha/entities?for=wifi|room|vacuum|pc_locked  (parents)
export default withAuth(async (req, res) => {
  if (req.method !== "GET") return res.status(405).json({ error: "Method Not Allowed" });
  res.setHeader("Cache-Control", "no-store");
  const domains = LISTS[req.query.for] || SWITCHABLE_DOMAINS;
  if (!isConfigured()) return res.status(200).json({ configured: false, domains, entities: [] });
  try {
    return res.status(200).json({ configured: true, domains, entities: await listSwitchableEntities(domains) });
  } catch (error) {
    console.error("Home Assistant entity list failed:", error.message);
    return res.status(502).json({ configured: true, error: error.message });
  }
}, { parent: true });
