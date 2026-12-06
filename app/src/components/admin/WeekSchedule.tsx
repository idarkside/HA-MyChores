"use client";

import { useCallback, useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { api, post } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const TODS = ["Morning", "Afternoon", "Evening"];
const todDot = (t: string) => t === "Morning" ? "tod-morning" : t === "Afternoon" ? "tod-afternoon" : "tod-evening";
type Slot = { start_time: string; end_time: string; holiday_start_time: string; holiday_end_time: string };
type Week = Record<string, Record<string, Slot>>;
const FIELDS: (keyof Slot)[] = ["start_time", "end_time", "holiday_start_time", "holiday_end_time"];
const short = (t?: string) => (t ? t.slice(0, 5) : "--:--");
const todayName = (timeZone?: string) => new Date().toLocaleDateString("en-GB", { weekday: "long", timeZone });

export default function WeekSchedule({ kids }: { kids: { user_id: number; name: string }[] }) {
  const { toast } = useToast();
  const { timeZone } = useAuth();
  const [kidId, setKidId] = useState<number | null>(kids[0]?.user_id ?? null);
  const [week, setWeek] = useState<Week>({});
  const [day, setDay] = useState(() => todayName(timeZone));
  const [edit, setEdit] = useState<{ day: string; tod: string; slot: Slot } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (kidId == null && kids[0]) setKidId(kids[0].user_id); }, [kids, kidId]);

  const load = useCallback(async (id: number) => {
    const r = await post("/api/InternetSchedules/lookupuserschedules", { user_id: id });
    const rows = r.ok ? await r.json() : [];
    const w: Week = {};
    (Array.isArray(rows) ? rows : []).forEach((row: any) => {
      (w[row.day] ||= {})[row.time_of_day] = { start_time: row.start_time, end_time: row.end_time, holiday_start_time: row.holiday_start_time, holiday_end_time: row.holiday_end_time };
    });
    setWeek(w);
  }, []);
  useEffect(() => { if (kidId != null) load(kidId); }, [kidId, load]);

  async function saveField(id: number, d: string, tod: string, field: keyof Slot, value: string) {
    const r = await post("/api/InternetSchedules/updateuserschedule", { user_id: id, field, value, day: d, time_of_day: tod });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
  }

  async function saveEdit() {
    if (!edit || kidId == null) return;
    const s = edit.slot;
    if (FIELDS.some(f => !s[f])) { setError("Fill in all four times."); return; }
    if (s.start_time >= s.end_time || s.holiday_start_time >= s.holiday_end_time) { setError("Each end time must be after its start time."); return; }
    setBusy(true);
    try {
      const old = week[edit.day]?.[edit.tod];
      for (const f of FIELDS) if (!old || short(old[f]) !== s[f]) await saveField(kidId, edit.day, edit.tod, f, s[f]);
      await load(kidId); setEdit(null);
      toast({ title: "Schedule saved", description: `${edit.tod} on ${edit.day}` });
    } catch { setError("Couldn't save. Try again."); } finally { setBusy(false); }
  }

  async function copyMonday() {
    if (kidId == null || !week.Monday) return;
    setBusy(true);
    try {
      for (const d of DAYS.slice(1, 5)) for (const tod of TODS) {
        const src = week.Monday[tod], dst = week[d]?.[tod];
        if (!src) continue;
        for (const f of FIELDS) if (!dst || short(dst[f]) !== short(src[f])) await saveField(kidId, d, tod, f, short(src[f]));
      }
      await load(kidId);
      toast({ title: "Copied Monday to Tuesday–Friday" });
    } catch { toast({ title: "Couldn't copy every time", variant: "destructive" }); } finally { setBusy(false); }
  }

  const open = (d: string, tod: string) => {
    const s = week[d]?.[tod];
    setError("");
    setEdit({ day: d, tod, slot: { start_time: short(s?.start_time).replace("--:--", ""), end_time: short(s?.end_time).replace("--:--", ""), holiday_start_time: short(s?.holiday_start_time).replace("--:--", ""), holiday_end_time: short(s?.holiday_end_time).replace("--:--", "") } });
  };
  const kid = kids.find(k => k.user_id === kidId);

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Schedules</h1>
          <p className="mt-1 text-sm text-muted-foreground">When each part of the day is open. Dashed times are holiday hours.</p>
        </div>
        <div className="flex w-full gap-1 rounded-xl border bg-muted p-1 sm:w-auto" role="group" aria-label="Child">
          {kids.map(k => (
            <button key={k.user_id} aria-pressed={k.user_id === kidId} onClick={() => setKidId(k.user_id)}
              className={`tap flex-1 rounded-lg px-3 text-sm font-medium sm:flex-none ${k.user_id === kidId ? "bg-card shadow-sm" : "text-muted-foreground"}`}>{k.name}</button>
          ))}
        </div>
      </div>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
          <h2 className="text-sm font-semibold">{kid?.name ?? "—"}'s week</h2>
          <Button variant="outline" size="sm" className="tap" disabled={busy || !week.Monday} onClick={copyMonday}>Copy Monday to weekdays</Button>
        </div>

        {/* phone: one day at a time */}
        <div className="p-4 md:hidden">
          <div className="-mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1 pb-1" role="group" aria-label="Day">
            {DAYS.map(d => (
              <button key={d} aria-pressed={d === day} onClick={() => setDay(d)}
                className={`h-11 min-w-[48px] shrink-0 rounded-xl border px-2 text-sm font-medium ${d === day ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}>{d.slice(0, 3)}</button>
            ))}
          </div>
          {TODS.map(tod => {
            const s = week[day]?.[tod];
            return (
              <button key={tod} onClick={() => open(day, tod)} aria-label={`Edit ${tod} on ${day}`}
                className="mb-2 flex min-h-[56px] w-full items-center gap-3 rounded-xl border bg-muted px-3 text-left">
                <span className={`tod-dot ${todDot(tod)}`} /><span className="font-semibold">{tod}</span>
                <span className="ml-auto text-right font-semibold">{short(s?.start_time)}–{short(s?.end_time)}
                  <small className="block text-xs font-medium text-muted-foreground">Holiday {short(s?.holiday_start_time)}–{short(s?.holiday_end_time)}</small></span>
              </button>
            );
          })}
          <p className="text-xs text-muted-foreground">Tap a time to edit it.</p>
        </div>

        {/* tablet and up: whole week */}
        <div className="hidden overflow-x-auto p-4 md:block">
          <table className="w-full min-w-[720px] border-collapse text-center text-sm">
            <thead><tr><th className="p-2" />{DAYS.map(d => <th key={d} className="p-2 text-xs font-medium text-muted-foreground">{d.slice(0, 3)}</th>)}</tr></thead>
            <tbody>
              {TODS.map(tod => (
                <tr key={tod} className="border-t">
                  <td className="p-2 text-left"><span className="inline-flex items-center gap-2 font-medium"><span className={`tod-dot ${todDot(tod)}`} />{tod}</span></td>
                  {DAYS.map(d => {
                    const s = week[d]?.[tod];
                    return (
                      <td key={d} className="p-1.5">
                        <button onClick={() => open(d, tod)} aria-label={`Edit ${tod} on ${d}`} className="w-full rounded-lg border bg-muted px-2 py-1.5 text-xs hover:border-primary">
                          <span className="block font-medium">{short(s?.start_time)}–{short(s?.end_time)}</span>
                          <span className="mt-1 block rounded border border-dashed px-1 text-muted-foreground">{short(s?.holiday_start_time)}–{short(s?.holiday_end_time)}</span>
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-muted-foreground">Click a time to edit it.</p>
        </div>
      </Card>

      <Dialog open={!!edit} onOpenChange={o => { if (!o) setEdit(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>{edit?.tod} on {edit?.day} · {kid?.name}</DialogTitle></DialogHeader>
          {edit && (
            <div className="grid gap-3">
              <div className="grid grid-cols-2 gap-3">
                <TimeField label="Start" value={edit.slot.start_time} onChange={v => { setError(""); setEdit({ ...edit, slot: { ...edit.slot, start_time: v } }); }} />
                <TimeField label="End" value={edit.slot.end_time} onChange={v => { setError(""); setEdit({ ...edit, slot: { ...edit.slot, end_time: v } }); }} />
                <TimeField label="Holiday start" value={edit.slot.holiday_start_time} onChange={v => { setError(""); setEdit({ ...edit, slot: { ...edit.slot, holiday_start_time: v } }); }} />
                <TimeField label="Holiday end" value={edit.slot.holiday_end_time} onChange={v => { setError(""); setEdit({ ...edit, slot: { ...edit.slot, holiday_end_time: v } }); }} />
              </div>
              {error && <p className="text-sm text-off" role="alert">{error}</p>}
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button variant="outline" className="tap" onClick={() => setEdit(null)}>Cancel</Button>
            <Button className="tap" disabled={busy} onClick={saveEdit}>{busy ? "Saving…" : "Save"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function TimeField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="grid gap-1.5 text-sm font-medium text-muted-foreground">
      {label}
      <Input type="time" className="h-12 text-base text-foreground" value={value} onChange={e => onChange(e.target.value)} />
    </label>
  );
}
