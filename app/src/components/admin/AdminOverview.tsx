"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { ToastAction } from "@/components/ui/toast";
import { api, post } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

export interface Kid {
  user_id: number;
  name: string;
  username: string;
  holiday_mode?: boolean | number;
  override?: boolean | number;
  internet_Enabled?: boolean | number;
  extra_time_end?: string | Date | null;
}
interface Chore { user_chore_id: number; chore_name: string; time_of_day: string; is_done: number | boolean; is_confirmed: number | boolean; date_updated?: string }
interface QueueItem { id: number; user: string; user_id?: number; task_type: string; status: string }
interface Activity { at: string; text: string; kind: string; ok: boolean }

const TODS = ["Morning", "Afternoon", "Evening"];
const todDot = (t: string) => t === "Morning" ? "tod-morning" : t === "Afternoon" ? "tod-afternoon" : "tod-evening";
const AVATAR = [["#dfe6ff", "#2c3e9c"], ["#ffe2ec", "#9b2c55"], ["#e0f5e9", "#1d6b3d"], ["#fdf0d5", "#8a5200"], ["#ede4ff", "#5b3aa8"]];
const hhmmIn = (d: string | Date, timeZone?: string) => new Date(d).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", timeZone });

export function KidAvatar({ kid, index, size = 32 }: { kid: { name: string }; index: number; size?: number }) {
  const [bg, fg] = AVATAR[index % AVATAR.length];
  return <span className="grid shrink-0 place-items-center rounded-full font-semibold" style={{ width: size, height: size, background: bg, color: fg, fontSize: size * 0.42 }} aria-hidden="true">{kid.name?.[0]?.toUpperCase()}</span>;
}

function Switch({ on, label, onChange }: { on: boolean; label: string; onChange: (v: boolean) => void }) {
  return (
    <button role="switch" aria-checked={on} onClick={() => onChange(!on)}
      className="tap flex items-center justify-between gap-2 rounded-xl border bg-muted px-3 py-2 text-sm font-medium hover:bg-accent">
      {label}
      <span className={`relative h-[18px] w-[30px] shrink-0 rounded-full transition-colors ${on ? "bg-primary" : "bg-input"}`}>
        <span className={`absolute top-[2px] h-[14px] w-[14px] rounded-full bg-white shadow transition-all ${on ? "left-[14px]" : "left-[2px]"}`} />
      </span>
    </button>
  );
}

export default function AdminOverview({
  kids, queue, onEdit, onExtraTime, onHoliday, onOverride, onGround, onDeleteQueue, onGo, onCount,
}: {
  onCount?: (n: number) => void;
  kids: Kid[];
  queue: QueueItem[];
  onEdit: (kid: Kid) => void;
  onExtraTime: (kid: Kid) => void;
  onHoliday: (id: number, v: boolean) => void;
  onOverride: (id: number, v: boolean) => void;
  onGround: (id: number, grounded: boolean) => void;
  onDeleteQueue: (id: number) => void;
  onGo: (section: string) => void;
}) {
  const { toast } = useToast();
  const { timeZone } = useAuth();
  const hhmm = (d: string | Date) => hhmmIn(d, timeZone);
  const [chores, setChores] = useState<Record<number, Chore[]>>({});
  const [wifi, setWifi] = useState<Record<number, { enabled: boolean; pending: boolean; mixed: boolean; reason: string | null } | null>>({});
  const [activity, setActivity] = useState<Activity[]>([]);
  const [menuFor, setMenuFor] = useState<number | null>(null);
  const [review, setReview] = useState<Kid | null>(null);
  const [todayOpen, setTodayOpen] = useState(false);
  const [todayFilter, setTodayFilter] = useState<"all" | "done" | "todo">("all");
  const [leaving, setLeaving] = useState<Set<number>>(new Set());
  const kidIds = useMemo(() => kids.map(k => k.user_id).join(","), [kids]);
  const kidsRef = useRef(kids); kidsRef.current = kids;

  const load = useCallback(async () => {
    const list = kidsRef.current;
    const [choreRes, wifiRes, act] = await Promise.all([
      Promise.all(list.map(k => post("/api/chores/singleuserchores", { user_id: k.user_id }).then(r => r.ok ? r.json() : []).catch(() => []))),
      Promise.all(list.map(k => api(`/api/wifi/status?user_id=${k.user_id}`).then(r => r.ok ? r.json() : null).catch(() => null))),
      api("/api/admin/activity?limit=12").then(r => r.ok ? r.json() : []).catch(() => []),
    ]);
    const c: Record<number, Chore[]> = {}, w: typeof wifi = {};
    list.forEach((k, i) => { c[k.user_id] = Array.isArray(choreRes[i]) ? choreRes[i] : []; w[k.user_id] = wifiRes[i] ? { enabled: !!wifiRes[i].enabled, pending: !!wifiRes[i].pending, mixed: !!wifiRes[i].mixed, reason: wifiRes[i].source === "live" ? null : wifiRes[i].reason || null } : null; });
    setChores(c); setWifi(w); setActivity(Array.isArray(act) ? act : []);
  }, []);

  useEffect(() => { load(); const t = setInterval(load, 10000); return () => clearInterval(t); }, [load, kidIds]);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest?.("[data-kid-menu]")) setMenuFor(null); };
    document.addEventListener("mousedown", close); return () => document.removeEventListener("mousedown", close);
  }, []);

  const toCheck = kids.flatMap((k, i) => (chores[k.user_id] || []).filter(c => c.is_done && !c.is_confirmed).map(c => ({ kid: k, index: i, chore: c })));
  const all = kids.flatMap(k => chores[k.user_id] || []);
  const doneToday = all.filter(c => c.is_done).length;
  const wifiOn = kids.filter(k => wifi[k.user_id]?.enabled && !wifi[k.user_id]?.mixed).length;
  useEffect(() => { onCount?.(toCheck.length); }, [toCheck.length, onCount]);

  const patchChore = (id: number, patch: Partial<Chore>) =>
    setChores(prev => Object.fromEntries(Object.entries(prev).map(([k, list]) => [k, list.map(c => c.user_chore_id === id ? { ...c, ...patch } : c)])));

  const fadeThen = (id: number, fn: () => void) => { setLeaving(s => new Set(s).add(id)); setTimeout(() => { fn(); setLeaving(s => { const n = new Set(s); n.delete(id); return n; }); }, 200); };

  async function confirm(c: Chore, kid: Kid) {
    fadeThen(c.user_chore_id, () => patchChore(c.user_chore_id, { is_confirmed: 1 }));
    const r = await post("/api/chores/updateChoreConfirmation", { user_chore_id: c.user_chore_id, is_confirmed: true });
    if (!r.ok) { patchChore(c.user_chore_id, { is_confirmed: 0 }); toast({ title: "Couldn't confirm that chore", variant: "destructive" }); return; }
    toast({
      title: `Confirmed ${c.chore_name}`, description: kid.name,
      action: <ToastAction altText="Undo" onClick={async () => { patchChore(c.user_chore_id, { is_confirmed: 0 }); await post("/api/chores/updateChoreConfirmation", { user_chore_id: c.user_chore_id, is_confirmed: false }); }}>Undo</ToastAction>,
    });
  }

  async function sendBack(c: Chore, kid: Kid) {
    fadeThen(c.user_chore_id, () => patchChore(c.user_chore_id, { is_done: 0, is_confirmed: 0 }));
    const r = await post("/api/chores/sendBack", { user_chore_id: c.user_chore_id });
    if (!r.ok) { patchChore(c.user_chore_id, { is_done: 1 }); toast({ title: "Couldn't send that chore back", variant: "destructive" }); return; }
    toast({ title: `Sent ${c.chore_name} back`, description: `${kid.name} will see it as not done.` });
    setTimeout(load, 1500);
  }

  async function confirmAll(onlyKid?: Kid) {
    const ids = [...new Set(toCheck.filter(t => !onlyKid || t.kid.user_id === onlyKid.user_id).map(t => t.kid.user_id))];
    if (!ids.length) return;
    const count = toCheck.filter(t => ids.includes(t.kid.user_id)).length;
    setChores(prev => Object.fromEntries(Object.entries(prev).map(([k, list]) => [k, ids.includes(Number(k)) ? list.map(c => c.is_done ? { ...c, is_confirmed: 1 } : c) : list])));
    const res = await Promise.all(ids.map(id => post("/api/chores/confirmAllChores", { user_id: id })));
    if (res.some(r => !r.ok)) { toast({ title: "Some chores couldn't be confirmed", variant: "destructive" }); load(); return; }
    toast({ title: `Confirmed ${count} chore${count === 1 ? "" : "s"}` });
  }

  return (
    <div className="pb-28 lg:pb-0">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
          <p className="mt-1 text-sm text-muted-foreground">{new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", timeZone })}</p>
        </div>
        <div className="hidden gap-2 lg:flex">
          <Button variant="outline" className="tap" onClick={() => onGo("chores")}>+ Add chore</Button>
          <Button className="tap" disabled={!toCheck.length} onClick={() => confirmAll()}>Confirm all {toCheck.length || ""}</Button>
        </div>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        <Stat k="Waiting for you" v={toCheck.length} s={`chore${toCheck.length === 1 ? "" : "s"} to check`} />
        <Stat k="Chores done today" v={doneToday} s={`of ${all.length}`} onClick={() => { setTodayFilter("all"); setTodayOpen(true); }} />
        <Stat k="Wi-Fi on" v={wifiOn} s={`of ${kids.length} children`} onClick={() => onGo("queue")} />
        <Stat k="Queue" v={queue.length} s={`job${queue.length === 1 ? "" : "s"} waiting`} onClick={() => onGo("queue")} />
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[1.25fr_1fr]">
        <div className="grid gap-5">
          <Card>
            <div className="flex items-center justify-between border-b px-4 py-3">
              <h2 className="flex items-center gap-2 text-sm font-semibold">To check {toCheck.length > 0 && <span className="pill pill-wait">{toCheck.length}</span>}</h2>
            </div>
            <div className="px-4 py-1">
              {toCheck.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">All caught up. Nothing to check.</p> :
                toCheck.map(({ kid, index, chore }) => (
                  <div key={chore.user_chore_id} className={`flex flex-wrap items-center gap-3 border-b py-3 transition-all duration-200 last:border-0 ${leaving.has(chore.user_chore_id) ? "translate-x-3 opacity-0" : ""}`}>
                    <KidAvatar kid={kid} index={index} size={28} />
                    <div className="min-w-0 flex-1">
                      <div className="font-medium">{chore.chore_name}</div>
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground"><span className={`tod-dot ${todDot(chore.time_of_day)}`} />{kid.name} · {chore.time_of_day.toLowerCase()}</div>
                    </div>
                    <div className="flex w-full gap-2 pl-10 sm:w-auto sm:pl-0">
                      <Button variant="ghost" className="tap flex-1 sm:flex-none" onClick={() => sendBack(chore, kid)}>Send back</Button>
                      <Button variant="outline" className="tap flex-1 sm:flex-none" onClick={() => confirm(chore, kid)}>Confirm</Button>
                    </div>
                  </div>
                ))}
            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between border-b px-4 py-3">
              <h2 className="flex items-center gap-2 text-sm font-semibold">Queue {queue.length > 0 && <span className="pill pill-wait">{queue.length}</span>}</h2>
              <Button variant="ghost" size="sm" className="tap" onClick={() => onGo("queue")}>Wi-Fi and queue</Button>
            </div>
            <div className="px-4 py-1">
              {queue.length === 0 ? <p className="py-5 text-center text-sm text-muted-foreground">Nothing waiting. Wi-Fi changes appear here while they run.</p> :
                queue.map(q => (
                  <div key={q.id} className="flex items-center gap-3 border-b py-3 text-sm last:border-0">
                    <span className="flex-1">Change Wi-Fi for <b className="font-medium">{q.user}</b></span>
                    <span className={`pill pill-dot ${q.status === "active" ? "pill-info" : q.status === "pending" ? "pill-wait" : "pill-off"}`}>{q.status === "active" ? "Running" : q.status === "pending" ? "Waiting" : "Retrying"}</span>
                    {q.status !== "active" && <Button variant="ghost" size="sm" className="tap" aria-label={`Cancel job for ${q.user}`} onClick={() => onDeleteQueue(q.id)}>✕</Button>}
                  </div>
                ))}
            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between border-b px-4 py-3"><h2 className="text-sm font-semibold">Recent activity</h2><span className="text-xs text-muted-foreground">Live</span></div>
            <ul className="px-4 py-1">
              {activity.length === 0 && <li className="py-5 text-center text-sm text-muted-foreground">No activity yet today.</li>}
              {activity.map((a, i) => (
                <li key={i} className="flex items-start gap-3 border-b py-2.5 text-sm last:border-0">
                  <span className="w-11 shrink-0 text-xs text-muted-foreground">{hhmm(a.at)}</span>
                  <span className="flex-1">{a.text}</span>
                  {!a.ok && <span className="pill pill-off">Failed</span>}
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <div className="grid gap-3">
          {kids.map((k, i) => {
            const list = chores[k.user_id] || [];
            const done = list.filter(c => c.is_done).length;
            const waiting = list.filter(c => c.is_done && !c.is_confirmed).length;
            const w = wifi[k.user_id];
            const grounded = !k.internet_Enabled;
            const extra = k.extra_time_end && new Date(k.extra_time_end) > new Date() ? hhmm(k.extra_time_end) : null;
            return (
              <Card key={k.user_id} className="p-4">
                <div className="flex items-center gap-3">
                  <KidAvatar kid={k} index={i} />
                  <span className="text-[15px] font-semibold">{k.name}</span>
                  {w == null ? <span className="pill pill-neutral">Wi-Fi unknown</span>
                    : w.pending ? <span className="pill pill-dot pill-wait">Changing…</span>
                    : w.mixed ? <span className="pill pill-dot pill-wait">Wi-Fi partly on</span>
                    : <span className={`pill pill-dot ${w.enabled ? "pill-ok" : "pill-off"}`}>Wi-Fi {w.enabled ? "on" : "off"}</span>}
                  <div className="relative ml-auto" data-kid-menu>
                    <Button variant="ghost" size="sm" className="tap" aria-label={`More for ${k.name}`} aria-expanded={menuFor === k.user_id} onClick={() => setMenuFor(m => m === k.user_id ? null : k.user_id)}>•••</Button>
                    {menuFor === k.user_id && (
                      <div role="menu" className="absolute right-0 top-full z-30 mt-1 w-52 rounded-xl border bg-popover p-1 text-sm shadow-lg">
                        <MenuItem onClick={() => { setMenuFor(null); setReview(k); }}>Review today's chores</MenuItem>
                        <MenuItem onClick={() => { setMenuFor(null); onEdit(k); }}>Edit {k.name}</MenuItem>
                        <Link role="menuitem" href={`/dashboard?user_id=${k.user_id}`} className="tap flex items-center rounded-lg px-3 py-2 hover:bg-accent">View as {k.name}</Link>
                      </div>
                    )}
                  </div>
                </div>
                {w?.reason && <p className="mt-1 text-xs text-muted-foreground">Wi-Fi: {w.reason}</p>}
                <div className="mt-2 flex flex-wrap gap-1.5 empty:hidden">
                  {waiting > 0 && <span className="pill pill-wait">{waiting} to check</span>}
                  {extra && <span className="pill pill-info">Extra time until {extra}</span>}
                  {!!k.holiday_mode && <span className="pill pill-neutral">Holiday hours</span>}
                  {!!k.override && <span className="pill pill-info">Override: always on</span>}
                  {grounded && <span className="pill pill-off">Grounded</span>}
                </div>
                <div className="mt-3 flex items-center gap-3 text-sm text-muted-foreground">
                  <span>{done}/{list.length}</span>
                  <span className="h-1 flex-1 overflow-hidden rounded-full bg-primary/15"><i className="block h-full bg-primary transition-all" style={{ width: `${list.length ? done / list.length * 100 : 0}%` }} /></span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Switch label="Holiday" on={!!k.holiday_mode} onChange={v => onHoliday(k.user_id, v)} />
                  <Switch label="Override" on={!!k.override} onChange={v => { onOverride(k.user_id, v); if (v && grounded) onGround(k.user_id, false); }} />
                  <Switch label="Grounded" on={grounded} onChange={v => { onGround(k.user_id, v); if (v && k.override) onOverride(k.user_id, false); }} />
                  <button className="tap rounded-xl border bg-muted px-3 py-2 text-left text-sm font-medium hover:bg-accent" onClick={() => onExtraTime(k)}>{extra ? "Edit extra time" : "+ Extra time"}</button>
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      {/* phone: Confirm all within thumb reach, above the bottom tabs */}
      {toCheck.length > 0 && (
        <div className="fixed inset-x-3 z-30 lg:hidden" style={{ bottom: "calc(76px + env(safe-area-inset-bottom))" }}>
          <Button className="h-12 w-full text-[15px] shadow-lg" onClick={() => confirmAll()}>Confirm all {toCheck.length}</Button>
        </div>
      )}

      {/* every child's chores today, from the "Chores done today" box */}
      <Dialog open={todayOpen} onOpenChange={setTodayOpen}>
        <DialogContent className="flex max-h-[90vh] flex-col sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Today's chores</DialogTitle>
            <p className="text-sm text-muted-foreground">{doneToday} of {all.length} done</p>
          </DialogHeader>
          <div className="grid grid-cols-3 gap-1 rounded-xl border bg-muted p-1" role="tablist" aria-label="Show">
            {([["all", `All ${all.length}`], ["done", `Done ${doneToday}`], ["todo", `Not done ${all.length - doneToday}`]] as const).map(([v, label]) => (
              <button key={v} role="tab" aria-selected={todayFilter === v} onClick={() => setTodayFilter(v)}
                className={`tap rounded-lg px-2 text-sm font-medium ${todayFilter === v ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}>{label}</button>
            ))}
          </div>
          <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
            {kids.map((k, i) => {
              const list = (chores[k.user_id] || []).filter(c => todayFilter === "all" || (todayFilter === "done" ? c.is_done : !c.is_done));
              if (!list.length) return null;
              return (
                <section key={k.user_id} className="mt-4 first:mt-1">
                  <h3 className="mb-1 flex items-center gap-2 font-semibold">
                    <KidAvatar kid={k} index={i} size={24} />{k.name}
                    <span className="ml-auto text-xs font-medium text-muted-foreground">
                      {(chores[k.user_id] || []).filter(c => c.is_done).length}/{(chores[k.user_id] || []).length} done
                    </span>
                  </h3>
                  {TODS.map(t => list.filter(c => c.time_of_day === t).map(c => (
                    <div key={c.user_chore_id} className="flex min-h-[48px] flex-wrap items-center gap-2 border-b py-2 text-sm last:border-0">
                      <span className={`tod-dot ${todDot(t)}`} title={t} />
                      <span className={`flex-1 ${c.is_done ? "" : "text-muted-foreground"}`}>{c.chore_name}</span>
                      {!c.is_done ? <span className="pill pill-neutral">Not done</span>
                        : c.is_confirmed ? <span className="pill pill-dot pill-ok">Checked</span>
                        : <span className="flex gap-1">
                            <Button variant="ghost" size="sm" className="tap" onClick={() => sendBack(c, k)}>Send back</Button>
                            <Button variant="outline" size="sm" className="tap" onClick={() => confirm(c, k)}>Confirm</Button>
                          </span>}
                    </div>
                  )))}
                </section>
              );
            })}
            {all.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">No chores today.</p>}
            {all.length > 0 && kids.every(k => !(chores[k.user_id] || []).some(c => todayFilter === "all" || (todayFilter === "done" ? c.is_done : !c.is_done))) &&
              <p className="py-8 text-center text-sm text-muted-foreground">{todayFilter === "done" ? "Nothing done yet." : "Everything's done."}</p>}
          </div>
          <DialogFooter><Button variant="outline" className="tap" onClick={() => setTodayOpen(false)}>Close</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!review} onOpenChange={o => { if (!o) setReview(null); }}>
        <DialogContent className="max-h-[85vh] sm:max-w-md">
          <DialogHeader><DialogTitle>{review?.name}'s chores today</DialogTitle></DialogHeader>
          <div className="max-h-[55vh] overflow-y-auto">
            {review && TODS.map(t => {
              const list = (chores[review.user_id] || []).filter(c => c.time_of_day === t);
              if (!list.length) return null;
              return (
                <section key={t} className="mb-3">
                  <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground"><span className={`tod-dot ${todDot(t)}`} />{t}</h3>
                  {list.map(c => (
                    <div key={c.user_chore_id} className="flex items-center gap-2 border-b py-2.5 text-sm last:border-0">
                      <span className="flex-1">{c.chore_name}</span>
                      {!c.is_done ? <span className="pill pill-neutral">Not done</span>
                        : c.is_confirmed ? <span className="pill pill-dot pill-ok">Checked</span>
                        : <><Button variant="ghost" size="sm" className="tap" onClick={() => sendBack(c, review)}>Send back</Button><Button variant="outline" size="sm" className="tap" onClick={() => confirm(c, review)}>Confirm</Button></>}
                    </div>
                  ))}
                </section>
              );
            })}
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" className="tap" onClick={() => setReview(null)}>Close</Button>
            {review && (chores[review.user_id] || []).some(c => c.is_done && !c.is_confirmed) && <Button className="tap" onClick={() => confirmAll(review)}>Confirm all</Button>}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Stat({ k, v, s, onClick }: { k: string; v: number; s: string; onClick?: () => void }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag onClick={onClick} className={`mc-card rounded-xl border bg-card p-3 text-left sm:p-4 ${onClick ? "hover:border-primary/40" : ""}`}>
      <div className="text-xs font-medium text-muted-foreground">{k}</div>
      <div className="mt-1 text-xl font-semibold tracking-tight sm:text-2xl">{v} <small className="text-xs font-medium text-muted-foreground">{s}</small></div>
    </Tag>
  );
}

function MenuItem({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return <button role="menuitem" onClick={onClick} className="tap flex w-full items-center rounded-lg px-3 py-2 text-left hover:bg-accent">{children}</button>;
}
