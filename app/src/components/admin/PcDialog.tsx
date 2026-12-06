"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { post } from "@/lib/api";
import type { PcSummary } from "@/context/AuthContext";
import EntityPicker from "./EntityPicker";

type Form = { host: string; vnc_password: string; pin: string; press_enter: boolean; lock_keys: "win_l" | "ctrl_alt_del"; lock_when_time_ends: boolean; locked_sensor: string | null };

const field = "grid gap-1.5";
const blank: Form = { host: "", vnc_password: "", pin: "", press_enter: false, lock_keys: "win_l", lock_when_time_ends: true, locked_sensor: null };

function Toggle({ on, onChange, title, hint }: { on: boolean; onChange: (v: boolean) => void; title: string; hint: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="tap flex w-full items-center justify-between gap-3 text-left">
      <span><span className="block text-sm font-semibold">{title}</span><span className="block text-xs text-muted-foreground">{hint}</span></span>
      <span className={`relative h-[18px] w-[30px] shrink-0 rounded-full transition-colors ${on ? "bg-primary" : "bg-input"}`}>
        <span className={`absolute top-[2px] h-[14px] w-[14px] rounded-full bg-white shadow transition-all ${on ? "left-[14px]" : "left-[2px]"}`} />
      </span>
    </button>
  );
}

// Setting up the PC a child unlocks from their dashboard.
export default function PcDialog({ child, pc, haConnected, open, onClose, onSaved }: {
  child: { user_id: number; name: string }; pc: PcSummary | null | undefined; haConnected: boolean; open: boolean; onClose: () => void; onSaved: () => void;
}) {
  const { toast } = useToast();
  const [form, setForm] = useState<Form>(blank);
  const [busy, setBusy] = useState<null | "save" | "test" | "remove">(null);

  useEffect(() => {
    if (!open) return;
    setForm(pc ? {
      host: pc.port === 5900 ? pc.host : `${pc.host}:${pc.port}`, vnc_password: "", pin: "",
      press_enter: pc.press_enter, lock_keys: pc.lock_keys, lock_when_time_ends: pc.lock_when_time_ends, locked_sensor: pc.locked_sensor,
    } : blank);
  }, [open, pc]);

  const body = () => ({ user_id: child.user_id, ...form });

  async function run(action: "save" | "test" | "remove") {
    if (action === "remove" && !window.confirm(`Remove ${child.name}'s PC? The saved PIN and VNC password are deleted.`)) return;
    setBusy(action);
    try {
      const r = await post(`/api/pc/${action}`, action === "remove" ? { user_id: child.user_id } : body());
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error || "Something went wrong");
      if (action === "test") toast({ title: "Connected", description: d.name ? `Logged in to ${d.name} over VNC.` : "Logged in over VNC." });
      else {
        toast({ title: action === "save" ? "PC saved" : "PC removed", description: child.name });
        onSaved();
        onClose();
      }
    } catch (e: any) {
      toast({ title: e.message, variant: "destructive" });
    } finally { setBusy(null); }
  }

  return (
    <Dialog open={open} onOpenChange={o => { if (!o) onClose(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{child.name}&apos;s PC</DialogTitle>
          <DialogDescription>MyChores types their Windows PIN over VNC when they unlock it. Their PC needs a VNC server running as a Windows service.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className={field}>
            <Label htmlFor="pc-host">PC address</Label>
            <Input id="pc-host" className="h-11" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="192.168.1.50 or sams-pc:5900" value={form.host} onChange={e => setForm({ ...form, host: e.target.value })} />
          </div>
          <div className={field}>
            <Label htmlFor="pc-vnc">VNC password</Label>
            <Input id="pc-vnc" type="password" autoComplete="new-password" className="h-11" placeholder={pc?.has_password ? "Saved. Leave blank to keep it" : "The VNC server's password"} value={form.vnc_password} onChange={e => setForm({ ...form, vnc_password: e.target.value })} />
          </div>
          <div className={field}>
            <Label htmlFor="pc-pin">Windows PIN</Label>
            <Input id="pc-pin" type="password" autoComplete="new-password" className="h-11" placeholder={pc?.has_pin ? "Saved. Leave blank to keep it" : "The PIN they sign in with"} value={form.pin} onChange={e => setForm({ ...form, pin: e.target.value })} />
            <p className="text-xs text-muted-foreground">Their Windows Hello PIN, never a Microsoft account password. Saved encrypted, and never shown again.</p>
          </div>
          <Toggle on={form.press_enter} onChange={v => setForm({ ...form, press_enter: v })} title="Press Enter after the PIN" hint="Only needed if their PIN doesn't sign in on its own, for example one with letters." />
          <div className={field}>
            <Label htmlFor="pc-lock">How to lock it</Label>
            <select id="pc-lock" className="h-11 rounded-md border bg-background px-3 text-sm" value={form.lock_keys} onChange={e => setForm({ ...form, lock_keys: e.target.value as Form["lock_keys"] })}>
              <option value="win_l">Windows + L</option>
              <option value="ctrl_alt_del">Ctrl + Alt + Del, then Lock</option>
            </select>
          </div>
          <Toggle on={form.lock_when_time_ends} onChange={v => setForm({ ...form, lock_when_time_ends: v })} title="Lock it when their time is up" hint="Only after they unlocked it from MyChores. A parent's unlock stays unlocked." />
          {haConnected && (
            <div className={field}>
              <Label>Locked sensor (optional)</Label>
              <p className="-mt-1 text-xs text-muted-foreground">A Home Assistant sensor that is on or &ldquo;Locked&rdquo; when the PC is locked, for example from HASS.Agent. With one, MyChores never types the PIN into an unlocked PC.</p>
              <EntityPicker list="pc_locked" single value={form.locked_sensor ? [form.locked_sensor] : []} onChange={ids => setForm({ ...form, locked_sensor: ids[0] || null })}
                empty="None chosen." placeholder="Search sensors, e.g. session state" />
            </div>
          )}
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          {pc ? <Button variant="ghost" className="tap text-off" onClick={() => run("remove")} disabled={!!busy}>Remove PC</Button> : <span />}
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="tap" onClick={() => run("test")} disabled={!!busy || !form.host}>{busy === "test" ? "Testing…" : "Test"}</Button>
            <Button className="tap" onClick={() => run("save")} disabled={!!busy || !form.host || (!pc?.has_pin && !form.pin)}>{busy === "save" ? "Saving…" : "Save"}</Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
