import { withAuth } from "@/server/auth";
import { query } from "@/server/db";
import { reconcileUserById } from "@/services/internet-status";
import { setUserEntities } from "@/server/users";
import { isRoomEntity, isVacuumEntity } from "@/services/vacuum";

// POST /api/accounts/update { id, name, username, dob?, unifi_wlan_id?, unifi_wlan_name?, ha_entities?: string[], vacuum_entity?: string | null, vacuum_robot?: string | null }  (parents)
export default withAuth(async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Method Not Allowed" });
  const b = req.body || {};
  if (!b.id || !b.name || !b.username) return res.status(400).json({ error: "Missing required fields." });
  if (b.vacuum_robot && !isVacuumEntity(b.vacuum_robot)) return res.status(400).json({ error: "Pick a vacuum entity." });
  if (b.vacuum_entity && !isRoomEntity(b.vacuum_entity)) return res.status(400).json({ error: "Pick a script or button for the room." });
  const unifiWlanId = b.unifi_wlan_id || null;
  // Saved alongside the id so the assignment survives UniFi re-issuing IDs.
  const unifiWlanName = unifiWlanId ? b.unifi_wlan_name || null : null;
  try {
    await query(
      "UPDATE Users SET name = ?, username = ?, dob = ?, unifi_wlan_id = ?, unifi_wlan_name = ? WHERE user_id = ?",
      [String(b.name).slice(0, 64), String(b.username).trim(), b.dob ? String(b.dob).slice(0, 10) : null, unifiWlanId, unifiWlanName, b.id]
    );
  } catch (e) {
    if (e?.code === "SQLITE_CONSTRAINT_UNIQUE") return res.status(409).json({ error: "That username is taken." });
    throw e;
  }
  if (Array.isArray(b.ha_entities)) await setUserEntities(b.id, b.ha_entities);
  if (b.vacuum_entity !== undefined) await setUserEntities(b.id, b.vacuum_entity ? [b.vacuum_entity] : [], "vacuum");
  if (b.vacuum_robot !== undefined) await setUserEntities(b.id, b.vacuum_robot ? [b.vacuum_robot] : [], "robot");
  res.status(200).json({ success: true });
  reconcileUserById(query, b.id, "Wi-Fi assignment changed");
}, { parent: true });
