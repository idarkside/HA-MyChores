// Browser side of PWA + push notifications.
import { api, post, withBase } from "@/lib/api";

export const swSupported = () => typeof window !== "undefined" && "serviceWorker" in navigator;
export const pushSupported = () => swSupported() && "PushManager" in window && "Notification" in window;
export const isIOS = () => typeof navigator !== "undefined" && /iphone|ipad|ipod/i.test(navigator.userAgent);
/** Opened from the home screen (installed) rather than in a browser tab. */
export const isStandalone = () =>
  typeof window !== "undefined" && (window.matchMedia?.("(display-mode: standalone)").matches || (navigator as any).standalone === true);

export async function registerServiceWorker() {
  if (!swSupported()) return null;
  try {
    return await navigator.serviceWorker.register(withBase("/sw.js"), { scope: withBase("/") });
  } catch (e) {
    console.warn("Service worker registration failed:", e);
    return null;
  }
}

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map(c => c.charCodeAt(0)));
}

export type PushState = "unsupported" | "needs-install" | "denied" | "off" | "on" | "not-configured";

export async function getPushState(): Promise<PushState> {
  if (isIOS() && !isStandalone()) return "needs-install";
  if (!pushSupported()) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  return sub ? "on" : "off";
}

/** Ask permission (must be called from a tap) and register this device for the user. */
export async function enablePush(): Promise<PushState> {
  if (isIOS() && !isStandalone()) return "needs-install";
  if (!pushSupported()) return "unsupported";
  const keyRes = await api("/api/push/key");
  const { publicKey } = keyRes.ok ? await keyRes.json() : { publicKey: null };
  if (!publicKey) return "not-configured";

  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "denied" : "off";

  const reg = (await navigator.serviceWorker.getRegistration()) || (await registerServiceWorker());
  if (!reg) return "unsupported";
  await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey) });

  const r = await post("/api/push/subscribe", { subscription: sub.toJSON() });
  return r.ok ? "on" : "off";
}

export async function disablePush(): Promise<PushState> {
  const reg = await navigator.serviceWorker?.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    await post("/api/push/unsubscribe", { endpoint: sub.endpoint }).catch(() => {});
    await sub.unsubscribe().catch(() => {});
  }
  return "off";
}

/** Keep the server's record of this device pointed at whoever is logged in now. */
export async function refreshPushOwner() {
  if (!pushSupported() || Notification.permission !== "granted") return;
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) await post("/api/push/subscribe", { subscription: sub.toJSON() }).catch(() => {});
}
