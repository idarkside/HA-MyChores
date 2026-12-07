"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import Logo from "@/components/Logo";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import EntityPicker from "@/components/admin/EntityPicker";
import { useAuth, type User } from "@/context/AuthContext";
import { api, getJson, post } from "@/lib/api";
import type { SystemSettings } from "@/components/admin/SettingsSection";

type Step = 1 | 2 | 3 | 4;
const STEPS = ["Your household", "Children", "Wi-Fi", "Robot vacuum"];
const field = "grid gap-1.5";
const errorOf = async (r: Response, fallback: string) => (await r.json().catch(() => ({}))).error || fallback;

export default function SetupPage() {
  const router = useRouter();
  const { user, authReady, refreshUser, users, GetUsers } = useAuth();
  const [step, setStep] = useState<Step | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Start at step 1 if setup is still open, otherwise leave.
  useEffect(() => {
    if (!authReady || step !== null) return;
    getJson("/api/system/public", { setup: false }).then(d => {
      if (d.setup) setStep(1);
      else router.replace(user?.is_admin ? "/admin" : "/");
    });
  }, [authReady, step, user, router]);

  if (step === null) return <main className="grid min-h-[60vh] place-items-center text-sm text-muted-foreground">Loading…</main>;

  return (
    <main className="mx-auto w-full max-w-md px-4 pb-16 pt-6">
      <div className="mb-5 flex items-center gap-3">
        <Logo size={40} />
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Set up MyChores</h1>
          <p className="text-sm text-muted-foreground">Step {step} of {STEPS.length}: {STEPS[step - 1]}</p>
        </div>
      </div>
      <ol className="mb-5 grid grid-cols-4 gap-2" aria-label="Setup progress">
        {STEPS.map((s, i) => (
          <li key={s} className={`h-1.5 rounded-full ${i < step ? "bg-primary" : "bg-muted"}`} aria-current={i + 1 === step ? "step" : undefined}>
            <span className="sr-only">{s}{i + 1 < step ? " (done)" : ""}</span>
          </li>
        ))}
      </ol>
      {error && <p role="alert" className="mb-4 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm">{error}</p>}

      {step === 1 && <HouseholdStep busy={busy} onSubmit={async form => {
        setBusy(true); setError(null);
        try {
          const r = await post("/api/setup", form);
          if (!r.ok) throw new Error(await errorOf(r, "Couldn't finish setup"));
          await refreshUser();
          setStep(2);
        } catch (e: any) {
          setError(e.message);
        } finally { setBusy(false); }
      }} />}

      {step === 2 && <ChildrenStep kids={users.filter(u => !u.is_admin)} reload={GetUsers} onError={setError} onNext={() => { setError(null); setStep(3); }} />}

      {step === 3 && <WifiStep kids={users.filter(u => !u.is_admin)} reload={GetUsers} onError={setError} onBack={() => setStep(2)} onDone={() => { setError(null); setStep(4); }} />}

      {step === 4 && <VacuumStep kids={users.filter(u => !u.is_admin)} reload={GetUsers} onError={setError} onBack={() => setStep(3)} onDone={() => router.replace("/admin")} />}
    </main>
  );
}

function HouseholdStep({ busy, onSubmit }: { busy: boolean; onSubmit: (f: { household: string; name: string; username: string; password: string }) => void }) {
  const [f, setF] = useState({ household: "", name: "", username: "", password: "", confirm: "" });
  const mismatch = !!f.confirm && f.password !== f.confirm;
  const ready = f.household.trim() && f.name.trim() && f.username.trim() && f.password.length >= 8 && f.password === f.confirm;
  return (
    <Card className="p-4">
      <p className="mb-4 text-sm text-muted-foreground">You&apos;ll be the first parent. Parents set chores, check them and decide when Wi-Fi is allowed.</p>
      <form className="grid gap-4" onSubmit={e => { e.preventDefault(); if (ready && !busy) onSubmit(f); }}>
        <div className={field}><Label htmlFor="s-household">Household name</Label>
          <Input id="s-household" className="h-11" placeholder="e.g. The Smiths" value={f.household} onChange={e => setF({ ...f, household: e.target.value })} autoFocus /></div>
        <div className={field}><Label htmlFor="s-name">Your name</Label>
          <Input id="s-name" className="h-11" autoComplete="name" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></div>
        <div className={field}><Label htmlFor="s-user">Username</Label>
          <Input id="s-user" className="h-11" autoComplete="username" autoCapitalize="none" spellCheck={false} value={f.username} onChange={e => setF({ ...f, username: e.target.value })} />
          <span className="text-xs text-muted-foreground">Letters, numbers, dots, dashes or underscores.</span></div>
        <div className={field}><Label htmlFor="s-pass">Password</Label>
          <Input id="s-pass" type="password" className="h-11" autoComplete="new-password" value={f.password} onChange={e => setF({ ...f, password: e.target.value })} />
          <span className="text-xs text-muted-foreground">At least 8 characters.</span></div>
        <div className={field}><Label htmlFor="s-confirm">Password again</Label>
          <Input id="s-confirm" type="password" className="h-11" autoComplete="new-password" aria-invalid={mismatch} value={f.confirm} onChange={e => setF({ ...f, confirm: e.target.value })} />
          {mismatch && <span className="text-xs text-destructive">The passwords don&apos;t match.</span>}</div>
        <Button type="submit" className="h-11" disabled={!ready || busy}>{busy ? "Creating…" : "Create household"}</Button>
      </form>
    </Card>
  );
}

function ChildrenStep({ kids, reload, onError, onNext }: { kids: User[]; reload: () => Promise<void>; onError: (e: string | null) => void; onNext: () => void }) {
  const [f, setF] = useState({ name: "", username: "", password: "" });
  const [busy, setBusy] = useState(false);
  const ready = f.name.trim() && f.username.trim() && f.password.length >= 4;

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true); onError(null);
    try {
      const r = await post("/api/accounts/create", { ...f, is_admin: false });
      if (!r.ok) throw new Error(await errorOf(r, "Couldn't add that child"));
      setF({ name: "", username: "", password: "" });
      await reload();
      document.getElementById("c-name")?.focus();
    } catch (err: any) {
      onError(err.message);
    } finally { setBusy(false); }
  }

  return (
    <div className="grid gap-4">
      {kids.length > 0 && (
        <Card>
          <ul className="divide-y px-4">
            {kids.map(k => (
              <li key={k.user_id} className="flex min-h-11 items-center gap-3 py-2 text-sm">
                <Check className="h-4 w-4 text-primary" aria-hidden />
                <span className="flex-1 font-medium">{k.name}</span>
                <span className="text-muted-foreground">@{k.username}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <Card className="p-4">
        <p className="mb-4 text-sm text-muted-foreground">Each child logs in on their own phone or tablet. You can add more later in Family.</p>
        <form className="grid gap-4" onSubmit={add}>
          <div className={field}><Label htmlFor="c-name">Child&apos;s name</Label>
            <Input id="c-name" className="h-11" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></div>
          <div className={field}><Label htmlFor="c-user">Their username</Label>
            <Input id="c-user" className="h-11" autoCapitalize="none" spellCheck={false} value={f.username} onChange={e => setF({ ...f, username: e.target.value })} /></div>
          <div className={field}><Label htmlFor="c-pass">Their password</Label>
            <Input id="c-pass" type="password" className="h-11" autoComplete="new-password" value={f.password} onChange={e => setF({ ...f, password: e.target.value })} /></div>
          <Button type="submit" variant="outline" className="h-11" disabled={!ready || busy}>{busy ? "Adding…" : kids.length ? "Add another child" : "Add child"}</Button>
        </form>
      </Card>
      <Button className="h-11" onClick={onNext}>{kids.length ? "Next: Wi-Fi" : "Skip for now"}</Button>
    </div>
  );
}

function Choice({ options, value, onChange, label }: { options: { id: string; title: string; text: string }[]; value: string | null; onChange: (id: string) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid gap-2">
      {options.map(o => (
        <button key={o.id} type="button" role="radio" aria-checked={value === o.id} onClick={() => onChange(o.id)}
          className={`tap flex items-start gap-3 rounded-xl border bg-card px-3 py-3 text-left text-sm ${value === o.id ? "border-primary ring-2 ring-primary/30" : "hover:bg-accent"}`}>
          <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 ${value === o.id ? "border-primary" : "border-input"}`} aria-hidden="true">
            {value === o.id && <span className="h-2.5 w-2.5 rounded-full bg-primary" />}
          </span>
          <span><span className="block font-medium">{o.title}</span><span className="block text-xs text-muted-foreground">{o.text}</span></span>
        </button>
      ))}
    </div>
  );
}

type StepProps = { kids: User[]; reload: () => Promise<void>; onError: (e: string | null) => void; onBack: () => void; onDone: () => void };

function useSettings() {
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  useEffect(() => {
    api("/api/system/settings").then(r => r.json()).then(setSettings)
      .catch(() => setSettings({ controlMethod: "none", homeAssistant: false, vacuumEntity: null, vacuumAfterChores: false } as SystemSettings));
  }, []);
  return settings;
}

function StepButtons({ busy, onBack, onNext, next }: { busy: boolean; onBack: () => void; onNext: () => void; next: string }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <Button variant="outline" className="h-11" onClick={onBack} disabled={busy}>Back</Button>
      <Button className="h-11" onClick={onNext} disabled={busy}>{busy ? "Saving…" : next}</Button>
    </div>
  );
}

function WifiStep({ kids, reload, onError, onBack, onDone }: StepProps) {
  const settings = useSettings();
  const [method, setMethod] = useState<string | null>(null);
  const [picked, setPicked] = useState<Record<number, string[]>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (settings && method === null) setMethod(settings.homeAssistant && settings.controlMethod === "homeassistant" ? "homeassistant" : "none");
  }, [settings, method]);

  async function next() {
    setBusy(true); onError(null);
    try {
      if (method !== settings?.controlMethod) {
        const r = await post("/api/system/settings", { controlMethod: method });
        if (!r.ok) throw new Error(await errorOf(r, "Couldn't save the Wi-Fi choice"));
      }
      if (method === "homeassistant") {
        for (const k of kids) {
          const ids = picked[k.user_id];
          if (!ids) continue;
          const r = await post("/api/accounts/update", { id: k.user_id, name: k.name, username: k.username, dob: k.dob, ha_entities: ids });
          if (!r.ok) throw new Error(await errorOf(r, `Couldn't save ${k.name}'s switches`));
        }
        await reload();
      }
      setBusy(false);
      onDone();
    } catch (e: any) {
      onError(e.message);
      setBusy(false);
    }
  }

  if (!settings || method === null) return <p className="py-6 text-center text-sm text-muted-foreground">Loading…</p>;

  const options = [
    ...(settings.homeAssistant ? [{ id: "homeassistant", title: "Switch Wi-Fi with Home Assistant", text: "Children's Wi-Fi goes on when their chores are done and off otherwise." }] : []),
    { id: "none", title: "No Wi-Fi, just track chores", text: "Nothing is switched. You can turn Wi-Fi on later in Settings." },
  ];

  return (
    <div className="grid gap-4">
      <Choice label="Wi-Fi" options={options} value={method} onChange={setMethod} />
      {!settings.homeAssistant && (
        <p className="text-sm text-muted-foreground">Home Assistant isn&apos;t connected, so MyChores can&apos;t switch Wi-Fi yet.</p>
      )}
      {method === "homeassistant" && (kids.length === 0 ? (
        <Card className="p-4 text-sm text-muted-foreground">Add a child first, then pick their switches in Family.</Card>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            For each child, pick the Home Assistant entities that give them Wi-Fi: a switch for their network, an input_boolean your
            automations watch, a smart plug.
          </p>
          {kids.map(k => (
            <Card key={k.user_id} className="p-4">
              <h2 className="mb-3 font-semibold">{k.name}</h2>
              <EntityPicker value={picked[k.user_id] ?? k.ha_entities ?? []} onChange={ids => setPicked(p => ({ ...p, [k.user_id]: ids }))} />
            </Card>
          ))}
        </>
      ))}
      <StepButtons busy={busy} onBack={onBack} onNext={next} next="Next: vacuum" />
    </div>
  );
}

function VacuumStep({ kids, reload, onError, onBack, onDone }: StepProps) {
  const settings = useSettings();
  const [use, setUse] = useState<string | null>(null);
  const [vacuum, setVacuum] = useState<string | null>(null);
  const [afterChores, setAfterChores] = useState(false);
  const [rooms, setRooms] = useState<Record<number, string | null>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!settings || use !== null) return;
    const set = !!settings.vacuumEntity || kids.some(k => k.vacuum_entity);
    setUse(set ? "yes" : "no");
    setVacuum(settings.vacuumEntity);
    setAfterChores(settings.vacuumAfterChores);
  }, [settings, use, kids]);

  async function finish() {
    setBusy(true); onError(null);
    try {
      const on = use === "yes";
      const r = await post("/api/system/settings", { vacuumEntity: on ? vacuum : null, vacuumAfterChores: on && afterChores });
      if (!r.ok) throw new Error(await errorOf(r, "Couldn't save the vacuum"));
      for (const k of kids) {
        const room = on ? (k.user_id in rooms ? rooms[k.user_id] : k.vacuum_entity) : null;
        if (room === (k.vacuum_entity ?? null)) continue;
        const u = await post("/api/accounts/update", { id: k.user_id, name: k.name, username: k.username, dob: k.dob, vacuum_entity: room });
        if (!u.ok) throw new Error(await errorOf(u, `Couldn't save ${k.name}'s room`));
      }
      await reload();
      onDone();
    } catch (e: any) {
      onError(e.message);
      setBusy(false);
    }
  }

  if (!settings || use === null) return <p className="py-6 text-center text-sm text-muted-foreground">Loading…</p>;

  const pcNote = <p className="text-xs text-muted-foreground">Children can also unlock their PC once they&apos;ve earned it. That needs a VNC server on the PC, so set it up later in Family.</p>;

  if (!settings.homeAssistant) {
    return (
      <div className="grid gap-4">
        <Card className="p-4 text-sm text-muted-foreground">The robot vacuum needs Home Assistant, which isn&apos;t connected. You can set it up later in Settings.</Card>
        <StepButtons busy={busy} onBack={onBack} onNext={onDone} next="Finish" />
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      <Choice label="Robot vacuum" value={use} onChange={setUse} options={[
        { id: "yes", title: "Children can send the vacuum", text: "Each child gets a button that runs a script to clean their room." },
        { id: "no", title: "No vacuum", text: "You can add it later in Settings and Family." },
      ]} />
      {use === "yes" && (
        <>
          <p className="text-sm text-muted-foreground">
            A robot vacuum usually cleans the whole floor, so give each child a Home Assistant script (or a room button from your
            vacuum&apos;s integration) that sends it to just their room.
          </p>
          {kids.length === 0 ? (
            <Card className="p-4 text-sm text-muted-foreground">Add a child first, then pick their room script in Family.</Card>
          ) : kids.map(k => {
            const room = k.user_id in rooms ? rooms[k.user_id] : k.vacuum_entity;
            return (
              <Card key={k.user_id} className="p-4">
                <h2 className="font-semibold">{k.name}&apos;s room</h2>
                <p className="mb-3 mt-0.5 text-xs text-muted-foreground">The script that cleans their room. They get a button for it on their dashboard.</p>
                <EntityPicker list="room" single value={room ? [room] : []} onChange={ids => setRooms(r => ({ ...r, [k.user_id]: ids[0] || null }))}
                  empty="Nothing chosen: no vacuum button for them." placeholder="Search scripts, e.g. clean bedroom" />
              </Card>
            );
          })}
          <Card>
            <div className="p-4">
              <h2 className="font-semibold">The vacuum those scripts use</h2>
              <p className="mb-3 mt-0.5 text-xs text-muted-foreground">Optional. Only checked, never started directly: a busy vacuum isn&apos;t sent out again. More than one vacuum? Pick the one each room uses later in Family.</p>
              <EntityPicker list="vacuum" single value={vacuum ? [vacuum] : []} onChange={ids => setVacuum(ids[0] || null)}
                empty="None chosen: no busy check." placeholder="Search vacuums" />
            </div>
            <button type="button" role="switch" aria-checked={afterChores} onClick={() => setAfterChores(!afterChores)}
              className="tap flex w-full items-center justify-between gap-3 border-t px-4 py-3 text-left">
              <span><span className="block text-sm font-semibold">Only after chores are done</span><span className="block text-xs text-muted-foreground">The button works once the chores due so far are done.</span></span>
              <span className={`relative h-[18px] w-[30px] shrink-0 rounded-full transition-colors ${afterChores ? "bg-primary" : "bg-input"}`}>
                <span className={`absolute top-[2px] h-[14px] w-[14px] rounded-full bg-white shadow transition-all ${afterChores ? "left-[14px]" : "left-[2px]"}`} />
              </span>
            </button>
          </Card>
        </>
      )}
      {pcNote}
      <StepButtons busy={busy} onBack={onBack} onNext={finish} next="Finish" />
    </div>
  );
}
