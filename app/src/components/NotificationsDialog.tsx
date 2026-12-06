"use client";

import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { api, post } from "@/lib/api";
import { disablePush, enablePush, getPushState, isIOS, refreshPushOwner, registerServiceWorker, type PushState } from "@/lib/push";

type TypeInfo = { id: string; label: string; audience: "child" | "parent" };

/** Registers the service worker and keeps this device's notifications pointed at whoever is logged in. */
export function PwaSync() {
  const { user } = useAuth();
  useEffect(() => { registerServiceWorker(); }, []);
  useEffect(() => { if (user?.user_id) refreshPushOwner(); }, [user?.user_id]);
  return null;
}

export default function NotificationsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { user, isAdmin } = useAuth();
  const { toast } = useToast();
  const [state, setState] = useState<PushState | "loading">("loading");
  const [types, setTypes] = useState<TypeInfo[]>([]);
  const [prefs, setPrefs] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open || !user?.user_id) return;
    setState("loading");
    getPushState().then(setState).catch(() => setState("unsupported"));
    api("/api/push/prefs")
      .then(r => (r.ok ? r.json() : null))
      .then(d => { if (d) { setTypes(d.types); setPrefs(d.prefs); } })
      .catch(() => {});
  }, [open, user?.user_id]);

  const audience = isAdmin || user?.is_admin ? "parent" : "child";
  const mine = types.filter(t => t.audience === audience);

  async function turnOn() {
    if (!user?.user_id) return;
    setBusy(true);
    try {
      const s = await enablePush();
      setState(s);
      if (s === "on") toast({ title: "Notifications on", description: "You'll get alerts on this device." });
    } catch {
      toast({ title: "Couldn't turn on notifications", variant: "destructive" });
    } finally { setBusy(false); }
  }

  async function turnOff() {
    setBusy(true);
    setState(await disablePush());
    setBusy(false);
  }

  async function toggle(id: string, value: boolean) {
    if (!user?.user_id) return;
    setPrefs(p => ({ ...p, [id]: value }));
    const r = await post("/api/push/prefs", { prefs: { [id]: value } }).catch(() => null);
    if (!r?.ok) { setPrefs(p => ({ ...p, [id]: !value })); toast({ title: "Couldn't save that setting", variant: "destructive" }); }
  }

  async function test() {
    if (!user?.user_id) return;
    const r = await post("/api/push/test", {}).catch(() => null);
    const d = r?.ok ? await r.json() : { sent: 0 };
    toast({ title: d.sent ? "Test sent" : "Nothing was sent", description: d.sent ? "It should arrive in a few seconds." : "No devices are set up for notifications yet." });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Notifications</DialogTitle>
          <DialogDescription>{audience === "parent" ? "Know when chores need checking or something goes wrong." : "Know when your Wi-Fi is on and when chores need doing."}</DialogDescription>
        </DialogHeader>

        {state === "loading" && <p className="py-4 text-sm text-muted-foreground">Checking this device…</p>}

        {state === "needs-install" && (
          <div className="grid gap-3 rounded-xl border bg-muted p-4 text-sm">
            <p className="font-semibold">First, add MyChores to your Home Screen</p>
            <ol className="ml-5 list-decimal space-y-1.5 text-muted-foreground">
              <li>Tap the <b className="text-foreground">Share</b> button in Safari {isIOS() ? "(the square with an arrow)" : ""}</li>
              <li>Choose <b className="text-foreground">Add to Home Screen</b></li>
              <li>Open MyChores from the new icon, then come back here</li>
            </ol>
            <p className="text-xs text-muted-foreground">iPhones only allow notifications for apps on the Home Screen (iOS 16.4 or later).</p>
          </div>
        )}
        {state === "unsupported" && <p className="rounded-xl border bg-muted p-4 text-sm">This browser can't show notifications. Try Chrome on Android, or add MyChores to the Home Screen on an iPhone.</p>}
        {state === "not-configured" && <p className="rounded-xl border bg-muted p-4 text-sm">Notifications aren't set up on the server yet. Ask a parent to add the notification keys.</p>}
        {state === "denied" && (
          <p className="rounded-xl border bg-muted p-4 text-sm">Notifications are blocked for MyChores on this device. Turn them on in your phone's <b>Settings</b> (Notifications → MyChores, or the site settings in your browser), then come back.</p>
        )}
        {state === "off" && (
          <Button className="h-12 text-[15px]" disabled={busy} onClick={turnOn}>{busy ? "Turning on…" : "Turn on notifications"}</Button>
        )}

        {state === "on" && (
          <>
            <div className="flex items-center gap-2 rounded-xl border px-4 py-3 text-sm"><span className="pill pill-dot pill-ok">On</span> for this device</div>
            <section className="grid gap-2">
              <h3 className="text-sm font-semibold text-muted-foreground">Tell me when</h3>
              {mine.map(t => (
                <button key={t.id} role="switch" aria-checked={prefs[t.id] !== false} onClick={() => toggle(t.id, prefs[t.id] === false)}
                  className="tap flex items-center justify-between gap-3 rounded-xl border bg-muted px-4 py-2.5 text-left text-sm font-medium">
                  {t.label}
                  <span className={`relative h-[22px] w-[38px] shrink-0 rounded-full transition-colors ${prefs[t.id] !== false ? "bg-primary" : "bg-input"}`}>
                    <span className={`absolute top-[3px] h-4 w-4 rounded-full bg-white shadow transition-all ${prefs[t.id] !== false ? "left-[19px]" : "left-[3px]"}`} />
                  </span>
                </button>
              ))}
            </section>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" className="tap" onClick={test}>Send a test</Button>
              <Button variant="ghost" className="tap" disabled={busy} onClick={turnOff}>Turn off here</Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
