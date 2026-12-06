import { getFlag } from "@/server/settings";
import { setupNeeded, householdName } from "@/server/setup";

// GET /api/system/public  (no login needed)
export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method Not Allowed" });
  res.setHeader("Cache-Control", "no-store");
  try {
    const [registration, setup, household] = await Promise.all([getFlag("Registration"), setupNeeded(), householdName()]);
    return res.status(200).json({ registration, setup, household });
  } catch (error) {
    console.error("Public settings failed:", error.message);
    return res.status(200).json({ registration: false, setup: false, household: null, error: "database" });
  }
}
