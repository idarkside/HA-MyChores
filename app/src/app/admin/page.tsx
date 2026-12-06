"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { LayoutGrid, ListChecks, CalendarDays, Users as UsersIcon, Wifi, Settings as SettingsIcon, MoreHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { useAuth, type User } from "@/context/AuthContext";
import { api, getJson, post } from "@/lib/api";
import AdminOverview from "@/components/admin/AdminOverview";
import WeekSchedule from "@/components/admin/WeekSchedule";
import ChoresSection from "@/components/admin/ChoresSection";
import FamilySection, { type UnifiWlan } from "@/components/admin/FamilySection";
import WifiSection, { type QueueItem } from "@/components/admin/WifiSection";
import SettingsSection, { type SystemSettings } from "@/components/admin/SettingsSection";

const NAV_MAIN = [
  { id: "overview", label: "Overview", icon: LayoutGrid },
  { id: "chores", label: "Chores", icon: ListChecks },
  { id: "schedule", label: "Schedules", icon: CalendarDays },
  { id: "users", label: "Family", icon: UsersIcon },
];
const NAV_SYSTEM = [
  { id: "queue", label: "Wi-Fi and queue", icon: Wifi },
  { id: "admin", label: "Settings", icon: SettingsIcon },
];

function NavButton({ item, active, badge, onClick }: { item: { id: string; label: string; icon: any }; active: boolean; badge?: number; onClick: () => void }) {
  const Icon = item.icon;
  return (
    <button onClick={onClick} aria-current={active ? "page" : undefined}
      className={`tap flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium ${active ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:bg-accent hover:text-foreground"}`}>
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />{item.label}
      {!!badge && <span className="pill pill-wait ml-auto">{badge}</span>}
    </button>
  );
}

export default function Admin() {
  const { user, isAdmin, authReady, users, setUsers, GetUsers } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const [section, setSection] = useState("overview");
  const [moreOpen, setMoreOpen] = useState(false);
  const [toCheckCount, setToCheckCount] = useState(0);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [wlans, setWlans] = useState<UnifiWlan[]>([]);
  const [wlansError, setWlansError] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [extra, setExtra] = useState<{ user_id: number; name: string; value: string } | null>(null);

  useEffect(() => {
    if (authReady && (!user || !isAdmin)) router.push("/");
  }, [user, isAdmin, authReady, router]);

  const fetchQueue = useCallback(async () => {
    const d = await getJson<{ queue: QueueItem[] }>("/api/queue/all", { queue: [] });
    setQueue(Array.isArray(d.queue) ? d.queue : []);
  }, []);

  const loadSettings = useCallback(async () => {
    setSettings(await getJson<SystemSettings | null>("/api/system/settings", null));
  }, []);

  const loadWlans = useCallback(async () => {
    try {
      const r = await api("/api/unifi/wlans");
      if (!r.ok) throw new Error(String(r.status));
      setWlans(await r.json());
      setWlansError(false);
    } catch {
      setWlansError(true); // keep the last list
    }
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    fetchQueue();
    loadSettings();
    const t = setInterval(() => { fetchQueue(); GetUsers(); }, 10_000);
    return () => clearInterval(t);
  }, [isAdmin, fetchQueue, loadSettings, GetUsers]);

  useEffect(() => {
    if (settings?.controlMethod !== "unifi") return;
    loadWlans();
    const t = setInterval(loadWlans, 10_000);
    return () => clearInterval(t);
  }, [settings?.controlMethod, loadWlans]);

  if (!user || !isAdmin) return null;

  const kids = users.filter(u => !u.is_admin);
  const patchUser = (id: number, patch: Partial<User>) => setUsers(users.map(u => (u.user_id === id ? { ...u, ...patch } : u)));
  const nameOf = (id: number) => users.find(u => u.user_id === id)?.name ?? "";

  async function call(url: string, body: object, ok: string, undo: () => void) {
    const r = await post(url, body).catch(() => null);
    if (r?.ok) toast({ title: ok });
    else { undo(); toast({ title: "Couldn't save that change", variant: "destructive" }); }
  }

  const setHoliday = (id: number, v: boolean) => {
    patchUser(id, { holiday_mode: v });
    call("/api/user/set_holiday_mode", { user_id: id, holiday_mode: v }, `Holiday hours ${v ? "on" : "off"} for ${nameOf(id)}`, () => patchUser(id, { holiday_mode: !v }));
  };
  const setOverride = (id: number, v: boolean) => {
    patchUser(id, { override: v });
    call("/api/user/set_override", { user_id: id, override: v }, v ? `${nameOf(id)}'s Wi-Fi stays on` : `Override off for ${nameOf(id)}`, () => patchUser(id, { override: !v }));
  };
  const setGrounded = (id: number, grounded: boolean) => {
    patchUser(id, { internet_Enabled: !grounded, grounded });
    call("/api/accounts/internet_enable", { id, internet_Enabled: !grounded }, grounded ? `${nameOf(id)} is grounded` : `${nameOf(id)} is no longer grounded`, () => patchUser(id, { internet_Enabled: grounded, grounded: !grounded }));
  };

  async function deleteQueueItem(id: number) {
    const r = await post("/api/queue/delete", { queue_id: id }, "DELETE").catch(() => null);
    toast({ title: r?.ok ? "Change cancelled" : "Couldn't cancel that change", variant: r?.ok ? "default" : "destructive" });
    fetchQueue();
  }

  function openExtraTime(k: { user_id: number; name: string; extra_time_end?: string | Date | null }) {
    const now = new Date();
    let d = k.extra_time_end ? new Date(k.extra_time_end) : now;
    if (d < now) { d = new Date(now); d.setMinutes(0, 0, 0); d.setHours(d.getHours() + 1); }
    setExtra({ user_id: k.user_id, name: k.name, value: format(d, "yyyy-MM-dd'T'HH:mm") });
  }

  async function saveExtraTime(clear = false) {
    if (!extra) return;
    // datetime-local is in the phone's time; send an exact instant.
    const iso = clear ? null : new Date(extra.value).toISOString();
    const r = await post("/api/user/update_extra_time", { user_id: extra.user_id, extra_time_end: iso }).catch(() => null);
    if (!r?.ok) { toast({ title: "Couldn't save extra time", variant: "destructive" }); return; }
    patchUser(extra.user_id, { extra_time_end: iso });
    toast({ title: clear ? `Extra time removed for ${extra.name}` : `Extra time for ${extra.name} until ${format(new Date(extra.value), "HH:mm")}` });
    setExtra(null);
  }

  const methodLabel = settings?.methods.find(m => m.id === settings.controlMethod)?.label ?? "…";
  const go = (id: string) => { setSection(id); window.scrollTo({ top: 0 }); };

  return (
    <div className="min-h-screen bg-background">
      <div className="lg:grid lg:grid-cols-[232px_minmax(0,1fr)]">
        <aside className="sticky top-[57px] hidden h-[calc(100vh-57px)] flex-col gap-0.5 overflow-y-auto border-r bg-[hsl(var(--sidebar-background))] px-3 py-4 lg:flex" aria-label="Admin sections">
          {NAV_MAIN.map(n => <NavButton key={n.id} item={n} active={section === n.id} badge={n.id === "overview" ? toCheckCount : 0} onClick={() => go(n.id)} />)}
          <div className="px-3 pb-1.5 pt-4 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">System</div>
          {NAV_SYSTEM.map(n => <NavButton key={n.id} item={n} active={section === n.id} badge={n.id === "queue" ? queue.length : 0} onClick={() => go(n.id)} />)}
        </aside>
        <main className="min-w-0 px-4 pb-32 pt-5 sm:px-6 lg:pb-12">
          <div className="mx-auto max-w-6xl">
            <Tabs value={section} onValueChange={setSection} className="w-full">
              <TabsContent value="overview" className="mt-0">
                <AdminOverview
                  kids={kids}
                  queue={queue}
                  onGo={go}
                  onEdit={k => { setEditId(k.user_id); go("users"); }}
                  onExtraTime={k => openExtraTime(k)}
                  onHoliday={setHoliday}
                  onOverride={setOverride}
                  onGround={setGrounded}
                  onDeleteQueue={deleteQueueItem}
                  onCount={setToCheckCount}
                />
              </TabsContent>
              <TabsContent value="chores" className="mt-0"><ChoresSection kids={kids} /></TabsContent>
              <TabsContent value="schedule" className="mt-0"><WeekSchedule kids={kids} /></TabsContent>
              <TabsContent value="users" className="mt-0">
                <FamilySection controlMethod={settings?.controlMethod ?? "none"} haConnected={!!settings?.homeAssistant} wlans={wlans} openId={editId} onOpened={() => setEditId(null)} />
              </TabsContent>
              <TabsContent value="queue" className="mt-0">
                <WifiSection controlMethod={settings?.controlMethod ?? "none"} methodLabel={methodLabel} wlans={wlans} wlansError={wlansError} users={users} queue={queue} onDeleteQueue={deleteQueueItem} />
              </TabsContent>
              <TabsContent value="admin" className="mt-0"><SettingsSection settings={settings} onChange={loadSettings} /></TabsContent>
            </Tabs>
          </div>
        </main>
      </div>

      {/* phone and tablet: bottom tabs */}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex justify-around border-t bg-card/95 px-1 pt-1 backdrop-blur lg:hidden"
        style={{ paddingBottom: "max(0.25rem, env(safe-area-inset-bottom))" }} aria-label="Admin sections">
        {NAV_MAIN.map(n => (
          <button key={n.id} onClick={() => go(n.id)} aria-current={section === n.id ? "page" : undefined}
            className={`relative grid min-h-[52px] min-w-[60px] place-items-center gap-0.5 rounded-lg px-2 text-[11px] font-medium ${section === n.id ? "bg-muted text-foreground" : "text-muted-foreground"}`}>
            <n.icon className="h-5 w-5" aria-hidden="true" />{n.label}
            {n.id === "overview" && toCheckCount > 0 && <span className="absolute right-2 top-1 h-2 w-2 rounded-full bg-[hsl(var(--warning))]" />}
          </button>
        ))}
        <button onClick={() => setMoreOpen(true)} aria-haspopup="dialog" aria-current={NAV_SYSTEM.some(n => n.id === section) ? "page" : undefined}
          className={`grid min-h-[52px] min-w-[60px] place-items-center gap-0.5 rounded-lg px-2 text-[11px] font-medium ${NAV_SYSTEM.some(n => n.id === section) ? "bg-muted text-foreground" : "text-muted-foreground"}`}>
          <MoreHorizontal className="h-5 w-5" aria-hidden="true" />More
        </button>
      </nav>
      <Dialog open={moreOpen} onOpenChange={setMoreOpen}>
        <DialogContent className="top-auto bottom-0 translate-y-0 rounded-b-none rounded-t-2xl sm:max-w-md">
          <DialogHeader><DialogTitle>More</DialogTitle></DialogHeader>
          <div className="grid gap-1 pb-2">
            {NAV_SYSTEM.map(n => <NavButton key={n.id} item={n} active={section === n.id} badge={n.id === "queue" ? queue.length : 0} onClick={() => { go(n.id); setMoreOpen(false); }} />)}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={!!extra} onOpenChange={o => { if (!o) setExtra(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Extra time for {extra?.name}</DialogTitle>
            <DialogDescription>Wi-Fi stays on until this time, even outside their schedule.</DialogDescription>
          </DialogHeader>
          <Input type="datetime-local" step={900} className="h-12" value={extra?.value ?? ""} onChange={e => extra && setExtra({ ...extra, value: e.target.value })} />
          <div className="grid grid-cols-4 gap-2">
            {[15, 30, 60, 120].map(m => (
              <Button key={m} variant="outline" className="tap" onClick={() => extra && setExtra({ ...extra, value: format(new Date(Date.now() + m * 60_000), "yyyy-MM-dd'T'HH:mm") })}>
                +{m < 60 ? `${m}m` : `${m / 60}h`}
              </Button>
            ))}
          </div>
          <DialogFooter className="gap-2 sm:justify-between">
            <Button variant="ghost" className="tap" onClick={() => saveExtraTime(true)}>Remove extra time</Button>
            <div className="flex gap-2">
              <Button variant="outline" className="tap" onClick={() => setExtra(null)}>Cancel</Button>
              <Button className="tap" onClick={() => saveExtraTime()} disabled={!extra?.value}>Save</Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
