/* MyChores service worker
 * - makes the app installable and shows a friendly page when there's no connection
 * - receives push notifications and opens the right page when one is tapped
 * Live data (API calls) is never cached: chores and Wi-Fi state must always be current.
 */
const VERSION = "mychores-v2";
// The app may be served under a base path; the service worker's scope is that path.
const BASE = new URL(self.registration.scope).pathname.replace(/\/$/, "");
const OFFLINE_URL = `${BASE}/offline.html`;
const PRECACHE = [OFFLINE_URL, `${BASE}/icon-192.png`, `${BASE}/apple-icon.png`];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(VERSION).then(c => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Pages: network first, offline page if the network is unreachable.
// Next.js build assets (immutable, hashed) are cached as they're used so the app shell loads fast.
self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith(`${BASE}/api/`)) return;

  if (req.mode === "navigate") {
    event.respondWith(fetch(req).catch(() => caches.match(OFFLINE_URL)));
    return;
  }
  if (url.pathname.startsWith(`${BASE}/_next/static/`)) {
    event.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
        return res;
      }))
    );
  }
});

self.addEventListener("push", event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) { data = { body: event.data && event.data.text() }; }
  const title = data.title || "MyChores";
  event.waitUntil(self.registration.showNotification(title, {
    body: data.body || "",
    icon: `${BASE}/icon-192.png`,
    badge: `${BASE}/icon-192.png`,
    tag: data.tag || undefined,
    renotify: !!data.tag,
    data: { url: data.url || `${BASE}/` },
  }));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const target = new URL((event.notification.data && event.notification.data.url) || `${BASE}/`, self.location.origin).href;
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const w of wins) {
      if (new URL(w.url).origin === self.location.origin) {
        await w.focus();
        if (w.url !== target && "navigate" in w) await w.navigate(target);
        return;
      }
    }
    await self.clients.openWindow(target);
  })());
});
