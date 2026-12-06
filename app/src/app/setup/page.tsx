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

type Step = 1 | 2 | 3;
const STEPS = ["Your household", "Children", "Wi-Fi"];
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
          <p className="text-sm text-muted-foreground">Step {step} of 3: {STEPS[step - 1]}</p>
        </div>
      </div>
      <ol className="mb-5 grid grid-cols-3 gap-2" aria-label="Setup progress">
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

      {step === 3 && <WifiStep kids={users.filter(u => !u.is_admin)} reload={GetUsers} onError={setError} onBack={() => setStep(2)} onDone={() => router.replace("/admin")} />}
    </main>
  );
}

function HouseholdStep({ busy, onSubmit }: { busy: boolean; onSubmit: (f: { household: string; name: string; username: string; password: string }) => void }) {
  const [f, setF] = useState({ household: "", name: "", username: "", password: "", confirm: "" });
  const mismatch = !!f.confirm && f.password !== f.confirm;
  const ready = f.household.trim() && f.name.trim() && f.username.trim() && f.password.length >= 4 && f.password === f.confirm;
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
          <Input id="s-pass" type="password" className="h-11" autoComplete="new-password" value={f.password} onChange={e => setF({ ...f, password: e.target.value })} /></div>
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
      <Button className="h-11" onClick={onNext}>{kids.length ? "Next: Wi-Fi switches" : "Skip for now"}</Button>
    </div>
  );
}

function WifiStep({ kids, reload, onError, onBack, onDone }: { kids: User[]; reload: () => Promise<void>; onError: (e: string | null) => void; onBack: () => void; onDone: () => void }) {
  const [settings, setSettings] = useState<{ controlMethod: string; homeAssistant: boolean } | null>(null);
  const [picked, setPicked] = useState<Record<number, string[]>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api("/api/system/settings").then(r => r.json()).then(setSettings).catch(() => setSettings({ controlMethod: "none", homeAssistant: false }));
  }, []);

  const useHA = settings?.controlMethod === "homeassistant";

  async function finish() {
    setBusy(true); onError(null);
    try {
      if (useHA) {
        for (const k of kids) {
          const ids = picked[k.user_id];
          if (!ids) continue;
          const r = await post("/api/accounts/update", { id: k.user_id, name: k.name, username: k.username, dob: k.dob, ha_entities: ids });
          if (!r.ok) throw new Error(await errorOf(r, `Couldn't save ${k.name}'s switches`));
        }
        await reload();
      }
      onDone();
    } catch (e: any) {
      onError(e.message);
      setBusy(false);
    }
  }

  if (!settings) return <p className="py-6 text-center text-sm text-muted-foreground">Loading…</p>;

  return (
    <div className="grid gap-4">
      {!useHA ? (
        <Card className="p-4 text-sm">
          <p className="font-medium">Home Assistant isn&apos;t connected</p>
          <p className="mt-1 text-muted-foreground">
            MyChores will keep track of who has earned their Wi-Fi without switching anything.
            Choose how to switch Wi-Fi later in Settings.
          </p>
        </Card>
      ) : kids.length === 0 ? (
        <Card className="p-4 text-sm text-muted-foreground">Add a child first, then pick their switches in Family.</Card>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            For each child, pick the Home Assistant entities that give them Wi-Fi: a switch for their network, an input_boolean your
            automations watch, a smart plug. MyChores turns them on when chores are done and off otherwise.
          </p>
          {kids.map(k => (
            <Card key={k.user_id} className="p-4">
              <h2 className="mb-3 font-semibold">{k.name}</h2>
              <EntityPicker value={picked[k.user_id] ?? k.ha_entities ?? []} onChange={ids => setPicked(p => ({ ...p, [k.user_id]: ids }))} />
            </Card>
          ))}
        </>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" className="h-11" onClick={onBack} disabled={busy}>Back</Button>
        <Button className="h-11" onClick={finish} disabled={busy}>{busy ? "Saving…" : "Finish"}</Button>
      </div>
    </div>
  );
}
