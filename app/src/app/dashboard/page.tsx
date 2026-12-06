"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { api, post } from "@/lib/api";
import PcCard from "@/components/PcCard";

interface Chore { user_chore_id: number; time_of_day: string; chore_name: string; is_done: number | boolean; is_confirmed: number | boolean }
interface Slot { time_of_day: string; start_time: string; end_time: string; holiday_start_time: string; holiday_end_time: string }
interface WifiStatus { method?: string; enabled: boolean; pending: boolean; source: "live" | "mychores"; holiday_mode: boolean; extra_time_end: string | null }

interface VacuumStatus {
  available: boolean;
  room?: { entity_id: string; name: string; state: string };
  vacuum?: { entity_id: string; name: string; state: string } | null;
  ready?: boolean; afterChores?: boolean; choresDone?: boolean;
}

const TODS = ["Morning", "Afternoon", "Evening"] as const;
const VACUUM_STATES: Record<string, string> = {
  docked: "Docked", idle: "Ready", paused: "Paused", cleaning: "Cleaning", returning: "Heading back", error: "Needs help",
  unavailable: "Can't reach it", missing: "Not found in Home Assistant",
};
const todClass = (t: string) => (t === "Morning" ? "tod-morning" : t === "Afternoon" ? "tod-afternoon" : "tod-evening");

export default function DashboardPage() {
  return (
    <Suspense fallback={null}>
      <Dashboard />
    </Suspense>
  );
}

function Dashboard() {
  const router = useRouter();
  const params = useSearchParams();
  const { user, authReady, users, timeZone } = useAuth();
  const { toast } = useToast();

  // Parents can open a child's dashboard with ?user_id=.
  const asked = params?.get("user_id");
  const viewId = user?.is_admin && asked ? Number(asked) : user?.user_id;
  const viewed = viewId === user?.user_id ? user : users.find(u => u.user_id === viewId) ?? null;

  const [chores, setChores] = useState<Chore[] | null>(null);
  const [schedule, setSchedule] = useState<Slot[]>([]);
  const [wifi, setWifi] = useState<WifiStatus | null>(null);
  // Kept through failed polls, so the row only hides once we know nothing is switched.
  const [wifiMethod, setWifiMethod] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [vacuum, setVacuum] = useState<VacuumStatus | null>(null);
  const [vacuumBusy, setVacuumBusy] = useState(false);

  useEffect(() => {
    if (authReady && !user) router.push("/");
  }, [authReady, user, router]);

  const loadChores = useCallback(async () => {
    if (!viewId) return;
    try {
      const r = await post("/api/chores/singleuserchores", { user_id: viewId });
      if (r.ok) setChores(await r.json());
    } catch { /* keep the last list while offline */ }
  }, [viewId]);

  const loadWifi = useCallback(async () => {
    if (!viewId) return;
    try {
      const r = await api(`/api/wifi/status?user_id=${viewId}`);
      const d = r.ok ? await r.json() : null;
      setWifi(d);
      if (d?.method) setWifiMethod(d.method);
    } catch {
      setWifi(null); // unknown: grey dot
    }
  }, [viewId]);

  const loadVacuum = useCallback(async () => {
    if (!viewId) return;
    try {
      const r = await api(`/api/vacuum/status?user_id=${viewId}`);
      setVacuum(r.ok ? await r.json() : null);
    } catch { /* keep the last state */ }
  }, [viewId]);

  useEffect(() => {
    if (!viewId) return;
    loadVacuum();
    const t = setInterval(loadVacuum, 10_000);
    return () => clearInterval(t);
  }, [viewId, loadVacuum]);

  async function startVacuum() {
    setVacuumBusy(true);
    try {
      const r = await post("/api/vacuum/start", { user_id: viewId });
      const d = await r.json().catch(() => ({}));
      if (r.ok) toast({ title: "The vacuum is on its way", description: d.name });
      else toast({ title: r.status === 409 ? "The vacuum is busy" : d.error || "Couldn't start the vacuum", description: r.status === 409 ? "Try again when it's back on its dock." : undefined, variant: "destructive" });
    } catch {
      toast({ title: "Couldn't start the vacuum", description: "Check your connection and try again.", variant: "destructive" });
    } finally {
      setVacuumBusy(false);
      setTimeout(loadVacuum, 2000);
    }
  }

  useEffect(() => {
    if (!viewId) return;
    post("/api/InternetSchedules/lookupuserschedulesday", { user_id: viewId })
      .then(r => (r.ok ? r.json() : []))
      .then(d => setSchedule(Array.isArray(d) ? d : []))
      .catch(() => {});
    loadChores();
    loadWifi();
    const choreTimer = setInterval(loadChores, 10_000);
    const wifiTimer = setInterval(loadWifi, 5_000);
    const clock = setInterval(() => setNow(new Date()), 60_000);
    return () => { clearInterval(choreTimer); clearInterval(wifiTimer); clearInterval(clock); };
  }, [viewId, loadChores, loadWifi]);

  async function toggleChore(c: Chore) {
    const done = !c.is_done;
    setChores(list => (list || []).map(x => (x.user_chore_id === c.user_chore_id ? { ...x, is_done: done, is_confirmed: done ? x.is_confirmed : 0 } : x)));
    try {
      const r = await post("/api/chores/updatesinglecuserchore", { user_chore_id: c.user_chore_id, is_done: done });
      if (!r.ok) throw new Error(String(r.status));
      // Wi-Fi may change within a few seconds of the last tick.
      setTimeout(loadWifi, 1500);
      setTimeout(loadWifi, 4000);
    } catch {
      toast({ title: "Couldn't save that", description: "Check your connection and try again.", variant: "destructive" });
    }
    loadChores();
  }

  if (!user || !viewId) return null;

  // Times on this screen are household time (from Home Assistant).
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone }).format(now));
  const minute = Number(new Intl.DateTimeFormat("en-GB", { minute: "numeric", timeZone }).format(now));
  const formatTime = (t?: string) => (t ? t.slice(0, 5) : "--:--");
  const holiday = wifi?.holiday_mode ?? !!viewed?.holiday_mode;
  const extraEnd = wifi?.extra_time_end ?? viewed?.extra_time_end ?? null;
  const extraUntil = extraEnd && new Date(extraEnd) > now ? new Date(extraEnd) : null;

  const choreList = chores || [];
  const doneCount = choreList.filter(c => c.is_done).length;
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const dateLabel = now.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", timeZone });
  // "now" marker across a 6am–10pm day
  const dayPos = Math.min(100, Math.max(0, ((hour + minute / 60) - 6) / 16 * 100));
  const slotFor = (t: string) => schedule.find(s => s.time_of_day?.toLowerCase() === t.toLowerCase());
  const slotLabel = (t: string) => {
    const s = slotFor(t);
    if (!s) return "No time set";
    return `${formatTime(holiday ? s.holiday_start_time : s.start_time)}–${formatTime(holiday ? s.holiday_end_time : s.end_time)}`;
  };
  const name = viewed?.name || viewed?.username || "";

  return (
    <div className="min-h-screen bg-background">
      <main className="mx-auto w-full max-w-6xl px-4 pb-16 pt-5 sm:px-6">
        <header className="mb-4">
          <h1 className="text-2xl font-semibold tracking-tight">{viewId === user.user_id ? `${greeting}, ${name}` : `${name}'s day`}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{dateLabel} · {doneCount} of {choreList.length} chores done</p>
        </header>

        {/* day timeline */}
        <div className="mb-6" aria-label="Today's schedule">
          <div className="relative grid h-1.5 grid-cols-3 gap-1">
            <i className="rounded-full tod-morning" /><i className="rounded-full tod-afternoon" /><i className="rounded-full tod-evening opacity-60" />
            <span className="absolute -top-1.5 h-4 w-0.5 rounded bg-foreground" style={{ left: `${dayPos}%` }} aria-hidden="true" />
          </div>
          <div className="mt-2 grid grid-cols-3 gap-1 text-xs text-muted-foreground">
            {TODS.map(t => <span key={t}><b className="font-semibold text-foreground">{t}</b> · {slotLabel(t)}</span>)}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {/* today */}
          <Card className="p-5">
            <h2 className="mb-3 text-sm font-semibold text-muted-foreground">Today</h2>
            <div className="text-3xl font-semibold leading-none tracking-tight">{doneCount} <span className="text-base font-medium text-muted-foreground">of {choreList.length} chores</span></div>
            <div className="my-4 h-1 overflow-hidden rounded-full bg-primary/15">
              <i className="block h-full bg-primary transition-all" style={{ width: `${choreList.length ? doneCount / choreList.length * 100 : 0}%` }} />
            </div>
            {wifiMethod && wifiMethod !== "none" && <div className="flex items-center gap-2 border-t pt-3 text-sm font-medium"
              title={wifi?.source === "live" ? "Live from your Wi-Fi" : "From MyChores' records"}>
              <span className={`h-2 w-2 rounded-full ${wifi === null ? "bg-muted-foreground" : wifi.enabled ? "bg-[hsl(var(--success))]" : "bg-[hsl(var(--danger))]"}`} aria-hidden="true" />
              {wifi === null ? "Wi-Fi status unknown" : `Wi-Fi ${wifi.enabled ? "on" : "off"}`}
              <span className="ml-auto text-xs text-muted-foreground">{wifi?.pending ? "Changing…" : "Live"}</span>
            </div>}
            {extraUntil && <p className="mt-3 pill pill-info">Extra time until {extraUntil.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", timeZone })}</p>}
            {holiday && <p className="mt-3 pill pill-neutral">Holiday hours</p>}
          </Card>

          {/* chores */}
          <Card className="p-5 md:row-span-2">
            <h2 className="mb-1 text-sm font-semibold text-muted-foreground">Chores</h2>
            {chores === null ? <p className="py-6 text-center text-sm text-muted-foreground">Loading…</p> : TODS.map(time => {
              const list = choreList.filter(c => c.time_of_day === time);
              if (!list.length) return null;
              return (
                <section key={time} className={`mt-4 first-of-type:mt-2 mc-tod-${time.toLowerCase()}`}>
                  <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    <span className={`tod-dot ${todClass(time)}`} aria-hidden="true" />{time}
                    <span className="ml-auto font-medium normal-case tracking-normal">{list.filter(c => c.is_done).length}/{list.length}</span>
                  </h3>
                  <ul className="mt-1">
                    {list.map(chore => (
                      <li key={chore.user_chore_id} className="border-b last:border-0">
                        <button type="button" role="checkbox" aria-checked={!!chore.is_done} onClick={() => toggleChore(chore)}
                          className="flex min-h-[48px] w-full items-center gap-3 py-2 text-left">
                          <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-md border-2 text-xs font-bold transition-colors ${chore.is_done ? "border-primary bg-primary text-primary-foreground" : "border-input"}`} aria-hidden="true">
                            {chore.is_done ? "✓" : ""}
                          </span>
                          <span className={`flex-1 text-[15px] font-medium ${chore.is_done ? "text-muted-foreground line-through decoration-1" : ""}`}>{chore.chore_name}</span>
                          {!!chore.is_done && (chore.is_confirmed
                            ? <span className="pill pill-dot text-ok" title="A parent has checked this chore">Checked</span>
                            : <span className="pill pill-dot text-wait" title="Waiting for a parent to check this chore">Awaiting check</span>)}
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
            {chores !== null && choreList.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">No chores today.</p>}
          </Card>

          {vacuum?.available && vacuum.room && (
            <Card className="p-5">
              <h2 className="mb-1 text-sm font-semibold text-muted-foreground">{viewId === user.user_id ? "Vacuum my room" : `Vacuum ${name}'s room`}</h2>
              <p className="text-[15px] font-medium">{vacuum.room.name}</p>
              {vacuum.vacuum && (
                <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                  <span className={`h-2 w-2 rounded-full ${vacuum.ready ? "bg-[hsl(var(--success))]" : "bg-[hsl(var(--warning))]"}`} aria-hidden="true" />
                  {vacuum.vacuum.name}: {VACUUM_STATES[vacuum.vacuum.state] || vacuum.vacuum.state}
                </p>
              )}
              {vacuum.afterChores && !vacuum.choresDone && <p className="mt-2 text-sm text-muted-foreground">Finish the chores due so far first.</p>}
              <Button variant={vacuum.ready ? "default" : "outline"} className="mt-4 h-12 w-full text-[15px]" onClick={startVacuum} disabled={vacuumBusy}>{vacuumBusy ? "Starting…" : "Start the vacuum"}</Button>
            </Card>
          )}

          <PcCard userId={viewId} self={viewId === user.user_id} name={name} />
        </div>
      </main>
    </div>
  );
}
