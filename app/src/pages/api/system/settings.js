import { withAuth } from "@/server/auth";
import { query } from "@/server/db";
import { getFlag, getString, setFlag, setString } from "@/server/settings";
import { METHODS, getControlMethod, availableMethods } from "@/services/internet-control";
import { timeZone } from "@/server/time";
import { householdName, setHouseholdName } from "@/server/setup";
import { isConfigured as haConfigured } from "@/services/homeassistant";
import { isVacuumEntity } from "@/services/vacuum";

// GET/POST /api/system/settings  (parents)
export default withAuth(async (req, res) => {
  if (req.method === "GET") {
    return res.status(200).json({
      household: await householdName(),
      registration: await getFlag("Registration"),
      controlMethod: await getControlMethod(query),
      methods: availableMethods(),
      timeZone: timeZone(),
      homeAssistant: haConfigured(),
      vacuumEntity: await getString("VacuumEntity", null),
      vacuumAfterChores: await getFlag("VacuumAfterChores"),
    });
  }
  if (req.method === "POST") {
    const { registration, controlMethod, household, vacuumEntity, vacuumAfterChores } = req.body || {};
    if (vacuumEntity && !isVacuumEntity(vacuumEntity)) return res.status(400).json({ error: "Pick a vacuum entity." });
    if (controlMethod !== undefined && !METHODS.includes(controlMethod)) return res.status(400).json({ error: "Unknown control method." });
    if (household !== undefined) {
      try { await setHouseholdName(household); } catch (e) { return res.status(e.status || 500).json({ error: e.message }); }
    }
    if (registration !== undefined) await setFlag("Registration", !!registration);
    if (controlMethod !== undefined) await setString("InternetControlMethod", controlMethod);
    if (vacuumEntity !== undefined) await setString("VacuumEntity", vacuumEntity || null);
    if (vacuumAfterChores !== undefined) await setFlag("VacuumAfterChores", !!vacuumAfterChores);
    return res.status(200).json({ success: true });
  }
  return res.status(405).json({ error: "Method Not Allowed" });
}, { parent: true });
