"use client";

import { useCallback, useEffect, useState } from "react";
import { Trash } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { post } from "@/lib/api";
import type { User } from "@/context/AuthContext";
import { KidAvatar } from "./AdminOverview";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const TODS = ["Morning", "Afternoon", "Evening"];
const todDot = (t: string) => (t === "Morning" ? "tod-morning" : t === "Afternoon" ? "tod-afternoon" : "tod-evening");

interface ChoreDef { chore_id: number; chore_name: string; time_of_day: string; days: string; is_holiday_required: number }

const daysOf = (days: string) => String(days || "").replace(/'/g, "").split(",").map(d => d.trim()).filter(Boolean);

export default function ChoresSection({ kids }: { kids: User[] }) {
  const { toast } = useToast();
  const [kidId, setKidId] = useState<number | null>(kids[0]?.user_id ?? null);
  const [list, setList] = useState<ChoreDef[]>([]);
  const [name, setName] = useState("");
  const [tod, setTod] = useState("Morning");
  const [days, setDays] = useState<string[]>(DAYS.slice(0, 5));
  const [holiday, setHoliday] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (kidId == null && kids[0]) setKidId(kids[0].user_id); }, [kids, kidId]);

  const load = useCallback(async (id: number) => {
    const r = await post("/api/chores/userchores", { user_id: id }).catch(() => null);
    setList(r?.ok ? await r.json() : []);
  }, []);
  useEffect(() => { if (kidId != null) load(kidId); }, [kidId, load]);

  const kid = kids.find(k => k.user_id === kidId);

  async function add() {
    if (!kid) return;
    if (!name.trim()) { toast({ title: "Give the chore a name", variant: "destructive" }); return; }
    if (!days.length) { toast({ title: "Pick at least one day", variant: "destructive" }); return; }
    setBusy(true);
    const r = await post("/api/chores/addchore", { user_id: kid.user_id, chore_name: name.trim(), time_of_day: tod, days, is_holiday_required: holiday }).catch(() => null);
    setBusy(false);
    if (!r?.ok) { toast({ title: "Couldn't add that chore", variant: "destructive" }); return; }
    toast({ title: "Chore added", description: `${name.trim()} for ${kid.name}` });
    setName("");
    load(kid.user_id);
  }

  async function remove(c: ChoreDef) {
    if (!kid || !window.confirm(`Delete "${c.chore_name}" for ${kid.name}?`)) return;
    const r = await post("/api/chores/deletechore", { chore_id: c.chore_id }, "DELETE").catch(() => null);
    if (!r?.ok) { toast({ title: "Couldn't delete that chore", variant: "destructive" }); return; }
    toast({ title: "Chore deleted", description: c.chore_name });
    load(kid.user_id);
  }

  if (!kids.length) {
    return (
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Chores</h1>
        <p className="mt-4 text-sm text-muted-foreground">Add a child in Family first.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight">Chores</h1>
        <p className="mt-1 text-sm text-muted-foreground">What each child does, and on which days</p>
      </div>

      <div className="mb-4 flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Child">
        {kids.map((k, i) => (
          <button key={k.user_id} role="tab" aria-selected={k.user_id === kidId} onClick={() => setKidId(k.user_id)}
            className={`tap flex shrink-0 items-center gap-2 rounded-full border px-3 text-sm font-medium ${k.user_id === kidId ? "border-primary bg-primary/10" : "bg-card"}`}>
            <KidAvatar kid={k} index={i} size={24} />{k.name}
          </button>
        ))}
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <Card className="grid gap-4 p-4">
          <h2 className="text-sm font-semibold">Add a chore for {kid?.name}</h2>
          <div className="grid gap-1.5">
            <Label htmlFor="chore-name">Chore</Label>
            <Input id="chore-name" className="h-11" placeholder="e.g. Make your bed" value={name} onChange={e => setName(e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label>Part of the day</Label>
            <div className="grid grid-cols-3 gap-1 rounded-xl border bg-muted p-1" role="radiogroup" aria-label="Part of the day">
              {TODS.map(t => (
                <button key={t} role="radio" aria-checked={tod === t} onClick={() => setTod(t)}
                  className={`tap flex items-center justify-center gap-1.5 rounded-lg px-2 text-sm font-medium ${tod === t ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}>
                  <span className={`tod-dot ${todDot(t)}`} aria-hidden="true" />{t}
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-1.5">
            <div className="flex items-center justify-between">
              <Label>Days</Label>
              <div className="flex gap-1 text-xs">
                <button className="tap px-2 text-muted-foreground underline-offset-2 hover:underline" onClick={() => setDays(DAYS.slice(0, 5))}>Weekdays</button>
                <button className="tap px-2 text-muted-foreground underline-offset-2 hover:underline" onClick={() => setDays(DAYS)}>Every day</button>
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1">
              {DAYS.map(d => {
                const on = days.includes(d);
                return (
                  <button key={d} aria-pressed={on} aria-label={d} onClick={() => setDays(on ? days.filter(x => x !== d) : [...days, d])}
                    className={`tap rounded-lg border text-sm font-medium ${on ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground"}`}>
                    {d.slice(0, 2)}
                  </button>
                );
              })}
            </div>
          </div>
          <button role="switch" aria-checked={holiday} onClick={() => setHoliday(!holiday)}
            className="tap flex items-center justify-between gap-3 rounded-xl border bg-muted px-3 text-left text-sm font-medium">
            Also during holiday hours
            <span className={`relative h-[18px] w-[30px] shrink-0 rounded-full transition-colors ${holiday ? "bg-primary" : "bg-input"}`}>
              <span className={`absolute top-[2px] h-[14px] w-[14px] rounded-full bg-white shadow transition-all ${holiday ? "left-[14px]" : "left-[2px]"}`} />
            </span>
          </button>
          <Button className="h-12 text-[15px]" onClick={add} disabled={busy}>Add chore</Button>
        </Card>

        <Card>
          <div className="border-b px-4 py-3 text-sm font-semibold">{kid?.name}&apos;s chores <span className="font-normal text-muted-foreground">({list.length})</span></div>
          {list.length === 0 ? <p className="px-4 py-8 text-center text-sm text-muted-foreground">No chores yet.</p> : TODS.map(t => {
            const group = list.filter(c => c.time_of_day === t);
            if (!group.length) return null;
            return (
              <section key={t} className="px-4 pb-2 pt-3">
                <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground"><span className={`tod-dot ${todDot(t)}`} />{t}</h3>
                <ul>
                  {group.map(c => (
                    <li key={c.chore_id} className="flex items-center gap-3 border-b py-2 last:border-0">
                      <div className="min-w-0 flex-1">
                        <div className="font-medium">{c.chore_name}</div>
                        <div className="text-xs text-muted-foreground">
                          {daysOf(c.days).length === 7 ? "Every day" : daysOf(c.days).map(d => d.slice(0, 3)).join(" · ")}
                          {Number(c.is_holiday_required) ? " · also on holidays" : ""}
                        </div>
                      </div>
                      <Button variant="ghost" className="tap w-11 px-0 text-muted-foreground" aria-label={`Delete ${c.chore_name}`} onClick={() => remove(c)}>
                        <Trash className="h-4 w-4" />
                      </Button>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </Card>
      </div>
    </div>
  );
}
