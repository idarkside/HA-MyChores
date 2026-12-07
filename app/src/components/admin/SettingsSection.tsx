"use client";

import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { post } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import EntityPicker from "@/components/admin/EntityPicker";

export interface Method { id: string; label: string; available: boolean; hint?: string | null }
export interface SystemSettings { household: string | null; registration: boolean; controlMethod: string; methods: Method[]; timeZone: string; homeAssistant: boolean; vacuumEntity: string | null; vacuumAfterChores: boolean }

export default function SettingsSection({ settings, onChange }: { settings: SystemSettings | null; onChange: () => void }) {
  const { toast } = useToast();
  const { users, GetUsers, user: me } = useAuth();

  const [household, setHousehold] = useState("");
  useEffect(() => { setHousehold(settings?.household || ""); }, [settings?.household]);

  async function save(patch: Partial<Pick<SystemSettings, "registration" | "controlMethod" | "household" | "vacuumEntity" | "vacuumAfterChores">>, message: string) {
    const r = await post("/api/system/settings", patch).catch(() => null);
    if (!r?.ok) { const d = await r?.json().catch(() => ({})); toast({ title: d?.error || "Couldn't save that setting", variant: "destructive" }); return; }
    toast({ title: message });
    onChange();
  }

  async function setParent(userId: number, name: string, status: boolean) {
    const r = await post("/api/accounts/adminchange", { user_id: userId, status }).catch(() => null);
    if (!r?.ok) {
      const d = await r?.json().catch(() => ({}));
      toast({ title: d?.error || "Couldn't change that", variant: "destructive" });
      return;
    }
    toast({ title: status ? `${name} is now a parent` : `${name} is no longer a parent` });
    GetUsers();
  }

  if (!settings) return <p className="text-sm text-muted-foreground">Loading…</p>;

  return (
    <div>
      <div className="mb-5"><h1 className="text-2xl font-semibold tracking-tight">Settings</h1><p className="mt-1 text-sm text-muted-foreground">Timezone: {settings.timeZone}</p></div>

      <Card className="mb-4">
        <form className="flex items-end gap-2 p-4" onSubmit={e => { e.preventDefault(); save({ household }, "Household renamed"); }}>
          <label className="grid flex-1 gap-1.5 text-sm font-medium" htmlFor="household">Household name
            <Input id="household" className="h-11" value={household} onChange={e => setHousehold(e.target.value)} />
          </label>
          <Button type="submit" variant="outline" className="h-11" disabled={!household.trim() || household.trim() === (settings.household || "")}>Save</Button>
        </form>
      </Card>

      <Card className="mb-4">
        <div className="border-b px-4 py-3"><h2 className="text-sm font-semibold">How Wi-Fi is switched</h2></div>
        <div className="grid gap-2 p-4" role="radiogroup" aria-label="How Wi-Fi is switched">
          {settings.methods.map(m => (
            <button key={m.id} role="radio" aria-checked={settings.controlMethod === m.id} disabled={!m.available}
              onClick={() => save({ controlMethod: m.id }, `Wi-Fi now switches with ${m.label}`)}
              className={`tap flex items-center gap-3 rounded-xl border px-3 py-2 text-left text-sm disabled:opacity-60 ${settings.controlMethod === m.id ? "border-primary ring-2 ring-primary/30" : "hover:bg-accent"}`}>
              <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${settings.controlMethod === m.id ? "border-primary" : "border-input"}`} aria-hidden="true">
                {settings.controlMethod === m.id && <span className="h-2.5 w-2.5 rounded-full bg-primary" />}
              </span>
              <span className="flex-1"><span className="font-medium">{m.label}</span>{m.hint && <span className="block text-xs text-muted-foreground">{m.hint}</span>}</span>
            </button>
          ))}
        </div>
      </Card>

      {settings.homeAssistant && (
        <Card className="mb-4">
          <div className="border-b px-4 py-3">
            <h2 className="text-sm font-semibold">Robot vacuum</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">Only checked, never started directly: a busy vacuum isn&apos;t sent out again. Each child&apos;s room script, and a different vacuum if their room uses one, is in Family.</p>
          </div>
          <div className="p-4">
            <EntityPicker list="vacuum" single value={settings.vacuumEntity ? [settings.vacuumEntity] : []}
              onChange={ids => save({ vacuumEntity: ids[0] || null }, ids[0] ? "Robot vacuum saved" : "Robot vacuum removed")}
              empty="None chosen: children can still start their room, without the busy check." placeholder="Search vacuums" />
          </div>
          <button role="switch" aria-checked={settings.vacuumAfterChores} onClick={() => save({ vacuumAfterChores: !settings.vacuumAfterChores }, settings.vacuumAfterChores ? "Children can vacuum any time" : "Vacuum only after chores")}
            className="tap flex w-full items-center justify-between gap-3 border-t px-4 py-3 text-left">
            <span><span className="block text-sm font-semibold">Only after chores are done</span><span className="block text-xs text-muted-foreground">The button works once the chores due so far are done, the same rule as Wi-Fi.</span></span>
            <span className={`relative h-[18px] w-[30px] shrink-0 rounded-full transition-colors ${settings.vacuumAfterChores ? "bg-primary" : "bg-input"}`}>
              <span className={`absolute top-[2px] h-[14px] w-[14px] rounded-full bg-white shadow transition-all ${settings.vacuumAfterChores ? "left-[14px]" : "left-[2px]"}`} />
            </span>
          </button>
        </Card>
      )}

      <Card className="mb-4">
        <button role="switch" aria-checked={settings.registration} onClick={() => save({ registration: !settings.registration }, settings.registration ? "Sign-ups turned off" : "Sign-ups turned on")}
          className="tap flex w-full items-center justify-between gap-3 px-4 py-3 text-left">
          <span><span className="block text-sm font-semibold">Allow sign-ups</span><span className="block text-xs text-muted-foreground">Shows &ldquo;Register&rdquo; on the login page. New accounts are children.</span></span>
          <span className={`relative h-[18px] w-[30px] shrink-0 rounded-full transition-colors ${settings.registration ? "bg-primary" : "bg-input"}`}>
            <span className={`absolute top-[2px] h-[14px] w-[14px] rounded-full bg-white shadow transition-all ${settings.registration ? "left-[14px]" : "left-[2px]"}`} />
          </span>
        </button>
      </Card>

      <Card>
        <div className="border-b px-4 py-3"><h2 className="text-sm font-semibold">Parents</h2></div>
        <ul className="px-4">
          {users.map(u => (
            <li key={u.user_id} className="flex min-h-[52px] items-center gap-3 border-b py-2 text-sm last:border-0">
              <span className="flex-1"><span className="font-medium">{u.name}</span> <span className="text-muted-foreground">@{u.username}</span></span>
              {u.is_admin
                ? <Button variant="ghost" className="tap" disabled={u.user_id === me?.user_id} onClick={() => setParent(u.user_id, u.name, false)}>Remove parent</Button>
                : <Button variant="outline" className="tap" onClick={() => setParent(u.user_id, u.name, true)}>Make parent</Button>}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
