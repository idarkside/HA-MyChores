import { withAuth } from "@/server/auth";
import { query } from "@/server/db";
import { reconcileUserById } from "@/services/internet-status";
import { setUserEntities } from "@/server/users";

// POST /api/accounts/update { id, name, username, dob?, unifi_wlan_id?, unifi_wlan_name?, ha_entities?: string[] }  (parents)
export default withAuth(async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });
  const b = req.body || {};
  if (!b.id || !b.name || !b.username) return res.status(400).json({ error: "Missing required fields." });
  const unifiWlanId = b.unifi_wlan_id || null;
  // Saved alongside the id so the assignment survives UniFi re-issuing IDs.
  const unifiWlanName = unifiWlanId ? b.unifi_wlan_name || null : null;
  try {
    await query(
      "UPDATE Users SET name = ?, username = ?, dob = ?, unifi_wlan_id = ?, unifi_wlan_name = ? WHERE user_id = ?",
      [String(b.name).slice(0, 64), String(b.username).trim(), b.dob ? String(b.dob).slice(0, 10) : null, unifiWlanId, unifiWlanName, b.id]
    );
  } catch (e) {
    if (e?.code === "ER_DUP_ENTRY") return res.status(409).json({ error: "That username is taken." });
    throw e;
  }
  if (Array.isArray(b.ha_entities)) await setUserEntities(b.id, b.ha_entities);
  res.status(200).json({ success: true });
  reconcileUserById(query, b.id, "Wi-Fi assignment changed");
}, { parent: true });
