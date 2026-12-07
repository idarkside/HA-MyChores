"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { post } from "@/lib/api";
import { useAuth, type User } from "@/context/AuthContext";
import { KidAvatar } from "./AdminOverview";
import EntityPicker from "./EntityPicker";
import PcDialog from "./PcDialog";

export interface UnifiWlan { id: string; name: string; enabled: boolean; hidden: boolean }

type Edit = { user_id: number; name: string; username: string; dob: string; unifi_wlan_id: string; unifi_wlan_name: string; ha_entities: string[]; vacuum_entity: string | null; vacuum_robot: string | null; password: string };

const field = "grid gap-1.5";

// openId: open this account's edit dialog (used by Overview's "Edit" menu item).
export default function FamilySection({ controlMethod, haConnected = false, wlans, openId, onOpened }: { controlMethod: string; haConnected?: boolean; wlans: UnifiWlan[]; openId?: number | null; onOpened?: () => void }) {
  const { users, GetUsers, user: me } = useAuth();
  const { toast } = useToast();
  const [edit, setEdit] = useState<Edit | null>(null);
  const [adding, setAdding] = useState<null | { parent: boolean }>(null);
  const [form, setForm] = useState({ name: "", username: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [pcFor, setPcFor] = useState<User | null>(null);
  const kids = users.filter(u => !u.is_admin);
  const parents = users.filter(u => u.is_admin);

  const wlanFor = (u: User) => u.unifi_wlan_name || wlans.find(w => w.id === u.unifi_wlan_id)?.name;

  async function saveEdit() {
    if (!edit) return;
    setBusy(true);
    try {
      const r = await post("/api/accounts/update", { id: edit.user_id, name: edit.name, username: edit.username, dob: edit.dob || null, unifi_wlan_id: edit.unifi_wlan_id || null, unifi_wlan_name: edit.unifi_wlan_name || null, ...(controlMethod === "homeassistant" ? { ha_entities: edit.ha_entities } : {}), ...(haConnected ? { vacuum_entity: edit.vacuum_entity, vacuum_robot: edit.vacuum_entity ? edit.vacuum_robot : null } : {}) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "Couldn't save");
      if (edit.password) {
        const p = await post("/api/accounts/change-password", { user_id: edit.user_id, new_password: edit.password });
        if (!p.ok) throw new Error((await p.json().catch(() => ({}))).error || "Couldn't change the password");
      }
      toast({ title: "Saved", description: edit.name });
      setEdit(null);
      GetUsers();
    } catch (e: any) {
      toast({ title: e.message || "Couldn't save", variant: "destructive" });
    } finally { setBusy(false); }
  }

  async function create() {
    if (!adding) return;
    setBusy(true);
    try {
      const r = await post("/api/accounts/create", { ...form, is_admin: adding.parent });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || "Couldn't create the account");
      toast({ title: adding.parent ? "Parent added" : "Child added", description: form.name || form.username });
      setAdding(null);
      setForm({ name: "", username: "", password: "" });
      GetUsers();
    } catch (e: any) {
      toast({ title: e.message, variant: "destructive" });
    } finally { setBusy(false); }
  }

  async function remove(u: User) {
    if (!window.confirm(`Delete ${u.name}'s account, chores and schedule? This can't be undone.`)) return;
    const r = await post("/api/accounts/delete", { user_id: u.user_id }).catch(() => null);
    if (!r?.ok) { toast({ title: "Couldn't delete that account", variant: "destructive" }); return; }
    toast({ title: "Account deleted", description: u.name });
    setEdit(null);
    GetUsers();
  }

  const open = (u: User) => {
    setEdit({ user_id: u.user_id, name: u.name || "", username: u.username, dob: u.dob ? String(u.dob).slice(0, 10) : "", unifi_wlan_id: u.unifi_wlan_id || "", unifi_wlan_name: u.unifi_wlan_name || "", ha_entities: u.ha_entities || [], vacuum_entity: u.vacuum_entity || null, vacuum_robot: u.vacuum_robot || null, password: "" });
  };

  useEffect(() => {
    if (openId == null) return;
    const u = users.find(x => x.user_id === openId);
    if (u) { open(u); onOpened?.(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openId, users]);

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-2xl font-semibold tracking-tight">Family</h1><p className="mt-1 text-sm text-muted-foreground">Accounts and what each child&apos;s Wi-Fi switches</p></div>
        <div className="flex gap-2">
          <Button variant="outline" className="tap" onClick={() => setAdding({ parent: true })}>+ Parent</Button>
          <Button className="tap" onClick={() => setAdding({ parent: false })}>+ Child</Button>
        </div>
      </div>
      <Card>
        <ul className="divide-y px-4">
          {kids.length === 0 && <li className="py-8 text-center text-sm text-muted-foreground">No children yet. Add one to start setting chores.</li>}
          {kids.map((u, i) => (
            <li key={u.user_id} className="flex flex-wrap items-center gap-3 py-3">
              <KidAvatar kid={u} index={i} size={36} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 font-semibold">{u.name}
                  <span className={`pill pill-dot ${u.Current_Internet_Status ? "pill-ok" : "pill-off"}`}>{u.Current_Internet_Status ? "Online" : "Offline"}</span>
                </div>
                <div className="break-words text-xs text-muted-foreground">
                  @{u.username}{controlMethod === "unifi" ? ` · Wi-Fi: ${wlanFor(u) || "none"}` : ""}
                  {controlMethod === "homeassistant" ? ` · Wi-Fi: ${u.ha_entities?.length ? u.ha_entities.join(", ") : "nothing chosen"}` : ""}
                  {u.vacuum_entity ? " · Vacuum room set" : ""}
                  {u.pc ? " · PC set up" : ""}
                </div>
              </div>
              <div className="flex gap-2">
                <Link href={`/dashboard?user_id=${u.user_id}`}><Button variant="ghost" className="tap">View as</Button></Link>
                <Button variant="outline" className="tap" onClick={() => open(u)}>Edit</Button>
              </div>
            </li>
          ))}
          {parents.map(u => (
            <li key={u.user_id} className="flex items-center gap-3 py-3">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-primary/15 text-sm font-semibold">{u.name?.[0]?.toUpperCase()}</span>
              <div className="flex-1"><div className="font-semibold">{u.name}</div><div className="text-xs text-muted-foreground">@{u.username} · parent</div></div>
              <Button variant="outline" className="tap" onClick={() => open(u)}>Edit</Button>
            </li>
          ))}
        </ul>
      </Card>

      <Dialog open={!!edit} onOpenChange={o => { if (!o) setEdit(null); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit {edit?.name}</DialogTitle>
            <DialogDescription>Changes apply straight away.</DialogDescription>
          </DialogHeader>
          {edit && (
            <div className="grid gap-4">
              <div className={field}><Label htmlFor="e-name">Name</Label><Input id="e-name" className="h-11" value={edit.name} onChange={e => setEdit({ ...edit, name: e.target.value })} /></div>
              <div className={field}><Label htmlFor="e-user">Username</Label><Input id="e-user" className="h-11" autoCapitalize="none" value={edit.username} onChange={e => setEdit({ ...edit, username: e.target.value })} /></div>
              <div className={field}><Label htmlFor="e-dob">Date of birth (optional)</Label><Input id="e-dob" type="date" className="h-11" value={edit.dob} onChange={e => setEdit({ ...edit, dob: e.target.value })} /></div>
              {controlMethod === "unifi" && !users.find(u => u.user_id === edit.user_id)?.is_admin && (
                <div className={field}>
                  <Label htmlFor="e-wlan">UniFi Wi-Fi network</Label>
                  <select id="e-wlan" className="h-11 rounded-md border bg-background px-3 text-sm"
                    value={wlans.find(w => w.id === edit.unifi_wlan_id)?.id || wlans.find(w => edit.unifi_wlan_name && w.name.trim().toLowerCase() === edit.unifi_wlan_name.trim().toLowerCase())?.id || ""}
                    onChange={e => { const w = wlans.find(x => x.id === e.target.value); setEdit({ ...edit, unifi_wlan_id: w?.id || "", unifi_wlan_name: w?.name || "" }); }}>
                    <option value="">None</option>
                    {wlans.map(w => <option key={w.id} value={w.id}>{w.name}{w.enabled ? "" : " (off)"}</option>)}
                  </select>
                </div>
              )}
              {controlMethod === "homeassistant" && !users.find(u => u.user_id === edit.user_id)?.is_admin && (
                <div className={field}>
                  <Label>Wi-Fi switches in Home Assistant</Label>
                  <p className="-mt-1 text-xs text-muted-foreground">Turned on when chores are done, off otherwise. Pick one or more.</p>
                  <EntityPicker value={edit.ha_entities} onChange={ids => setEdit({ ...edit, ha_entities: ids })} />
                </div>
              )}
              {haConnected && !users.find(u => u.user_id === edit.user_id)?.is_admin && (
                <div className={field}>
                  <Label>Vacuum their room</Label>
                  <p className="-mt-1 text-xs text-muted-foreground">A Home Assistant script (or room button) that sends the vacuum to just this child&apos;s room. They get a button for it on their dashboard.</p>
                  <EntityPicker list="room" single value={edit.vacuum_entity ? [edit.vacuum_entity] : []}
                    onChange={ids => setEdit({ ...edit, vacuum_entity: ids[0] || null })}
                    empty="Nothing chosen: no vacuum button for this child." placeholder="Search scripts, e.g. clean bedroom" />
                  {edit.vacuum_entity && (
                    <>
                      <p className="mt-2 text-xs text-muted-foreground">The vacuum that script uses, checked so a busy one isn&apos;t sent out. Only needed if you have more than one vacuum.</p>
                      <EntityPicker list="vacuum" single value={edit.vacuum_robot ? [edit.vacuum_robot] : []}
                        onChange={ids => setEdit({ ...edit, vacuum_robot: ids[0] || null })}
                        empty="None chosen: uses the robot vacuum from Settings." placeholder="Search vacuums" />
                    </>
                  )}
                </div>
              )}
              {!users.find(u => u.user_id === edit.user_id)?.is_admin && (() => {
                const u = users.find(x => x.user_id === edit.user_id);
                return (
                  <div className={field}>
                    <Label>Their PC</Label>
                    <div className="flex items-center justify-between gap-3 rounded-md border px-3 py-2">
                      <span className="min-w-0 break-words text-sm">{u?.pc ? <><b className="font-semibold">{u.pc.host}</b><span className="block text-xs text-muted-foreground">Unlocks with their PIN over VNC</span></> : <span className="text-muted-foreground">Not set up</span>}</span>
                      <Button variant="outline" className="tap shrink-0" onClick={() => u && setPcFor(u)}>{u?.pc ? "Change" : "Set up"}</Button>
                    </div>
                  </div>
                );
              })()}
              <div className={field}><Label htmlFor="e-pass">New password (leave blank to keep)</Label><Input id="e-pass" type="password" autoComplete="new-password" className="h-11" value={edit.password} onChange={e => setEdit({ ...edit, password: e.target.value })} /></div>
            </div>
          )}
          <DialogFooter className="gap-2 sm:justify-between">
            {edit && edit.user_id !== me?.user_id
              ? <Button variant="ghost" className="tap text-off" onClick={() => { const u = users.find(x => x.user_id === edit.user_id); if (u) remove(u); }}>Delete account</Button>
              : <span />}
            <div className="flex gap-2">
              <Button variant="outline" className="tap" onClick={() => setEdit(null)}>Cancel</Button>
              <Button className="tap" onClick={saveEdit} disabled={busy || !edit?.name || !edit?.username}>Save</Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {pcFor && <PcDialog child={{ user_id: pcFor.user_id, name: pcFor.name || pcFor.username }} pc={users.find(u => u.user_id === pcFor.user_id)?.pc} haConnected={haConnected}
        open={!!pcFor} onClose={() => setPcFor(null)} onSaved={GetUsers} />}

      <Dialog open={!!adding} onOpenChange={o => { if (!o) setAdding(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{adding?.parent ? "Add a parent" : "Add a child"}</DialogTitle>
            <DialogDescription>{adding?.parent ? "Parents can check chores and change settings." : "They log in with this username and password on their own phone or tablet."}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4">
            <div className={field}><Label htmlFor="a-name">Name</Label><Input id="a-name" className="h-11" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></div>
            <div className={field}><Label htmlFor="a-user">Username</Label><Input id="a-user" className="h-11" autoCapitalize="none" value={form.username} onChange={e => setForm({ ...form, username: e.target.value })} /></div>
            <div className={field}><Label htmlFor="a-pass">Password</Label><Input id="a-pass" type="password" autoComplete="new-password" className="h-11" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} /></div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="tap" onClick={() => setAdding(null)}>Cancel</Button>
            <Button className="tap" onClick={create} disabled={busy || !form.username || !form.password}>Add</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
