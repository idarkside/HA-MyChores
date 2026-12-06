import { withAuth } from "@/server/auth";
import { query } from "@/server/db";
import { getDriver, getControlMethod } from "@/services/internet-control";
import { TYPES, WIFI_TYPES, publicKey, getPrefs, setPrefs, saveSubscription, removeSubscription, notifyUser } from "@/services/push";

// /api/push/key | subscribe | unsubscribe | prefs | test
export default withAuth(async (req, res) => {
  const { action } = req.query;
  const userId = req.session.uid;
  if (action === "key" && req.method === "GET") return res.status(200).json({ publicKey: publicKey() });
  if (action === "subscribe" && req.method === "POST") {
    await saveSubscription(query, userId, req.body?.subscription, req.headers["user-agent"]);
    return res.status(200).json({ success: true });
  }
  if (action === "unsubscribe" && req.method === "POST") {
    if (!req.body?.endpoint) return res.status(400).json({ error: "Missing endpoint." });
    await removeSubscription(query, req.body.endpoint);
    return res.status(200).json({ success: true });
  }
  if (action === "prefs") {
    const prefs = req.method === "POST" ? await setPrefs(query, userId, req.body?.prefs) : await getPrefs(query, userId);
    // Without Wi-Fi switching, its notifications never come.
    const switches = getDriver(await getControlMethod(query)).switches;
    const types = Object.entries(TYPES).filter(([id]) => switches || !WIFI_TYPES.includes(id)).map(([id, t]) => ({ id, label: t.label, audience: t.audience }));
    return res.status(200).json({ types, prefs });
  }
  if (action === "test" && req.method === "POST") {
    const sent = await notifyUser(query, userId, "test", { title: "MyChores", body: "Notifications are working 🎉", url: "/", tag: "test" }, { force: true });
    return res.status(200).json({ sent });
  }
  return res.status(405).json({ error: "Method Not Allowed" });
});
