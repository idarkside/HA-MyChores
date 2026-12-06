"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";

export interface HaEntity { entity_id: string; name: string; state: string; domain: string }

const LIMIT = 60;

/** Live on/off/other label for an HA state. */
export function StatePill({ state }: { state: string }) {
  const cls = state === "on" ? "pill-ok" : state === "off" ? "pill-off" : "pill-wait";
  const text = state === "missing" ? "not found" : state;
  return <span className={`pill pill-dot ${cls}`}>{text}</span>;
}

// list: which entities to offer (see /api/ha/entities). single: pick at most one.
export default function EntityPicker({ value, onChange, list = "wifi", single = false, empty, placeholder = "Search switches, e.g. guest wifi" }: {
  value: string[]; onChange: (ids: string[]) => void; list?: "wifi" | "room" | "vacuum" | "pc_locked"; single?: boolean; empty?: string; placeholder?: string;
}) {
  const [entities, setEntities] = useState<HaEntity[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");

  useEffect(() => {
    let live = true;
    api(`/api/ha/entities?for=${list}`)
      .then(async r => {
        const d = await r.json().catch(() => ({}));
        if (!live) return;
        if (!r.ok) setError(d.error || "Couldn't reach Home Assistant");
        else if (!d.configured) setError("Home Assistant's API isn't available to MyChores.");
        else setEntities(d.entities || []);
      })
      .catch(() => live && setError("Couldn't reach Home Assistant"));
    return () => { live = false; };
  }, [list]);

  const byId = useMemo(() => new Map((entities || []).map(e => [e.entity_id, e])), [entities]);
  const selected = new Set(value);
  const toggle = (id: string) => onChange(selected.has(id) ? value.filter(v => v !== id) : single ? [id] : [...value, id]);

  const matches = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return (entities || []).filter(e => !selected.has(e.entity_id) && words.every(w => e.name.toLowerCase().includes(w) || e.entity_id.includes(w)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entities, q, value]);

  const row = (id: string, on: boolean) => {
    const e = byId.get(id);
    return (
      <li key={id}>
        <button type="button" onClick={() => toggle(id)} aria-pressed={on}
          className={`flex min-h-11 w-full items-center gap-3 px-3 py-2 text-left ${on ? "bg-primary/10" : "hover:bg-muted/60"}`}>
          <span className={`grid h-5 w-5 shrink-0 place-items-center rounded border ${on ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/40"}`}>
            {on && <Check className="h-3.5 w-3.5" />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{e?.name || id}</span>
            <span className="block truncate text-xs text-muted-foreground">{id}</span>
          </span>
          {entities && <StatePill state={e ? e.state : "missing"} />}
        </button>
      </li>
    );
  };

  return (
    <div className="grid gap-2">
      {value.length > 0 && (
        <ul className="divide-y overflow-hidden rounded-md border">{value.map(id => row(id, true))}</ul>
      )}
      {value.length === 0 && <p className="text-xs text-muted-foreground">{empty ?? "Nothing chosen: this child's Wi-Fi won't be switched."}</p>}
      {error ? (
        <p className="rounded-md border border-dashed p-3 text-sm text-muted-foreground">{error}</p>
      ) : single && value.length ? null : (
        <>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input type="search" className="h-11 pl-9" placeholder={placeholder} value={q} onChange={e => setQ(e.target.value)} aria-label="Search Home Assistant entities" />
          </div>
          {!entities ? (
            <p className="py-3 text-center text-sm text-muted-foreground">Loading from Home Assistant…</p>
          ) : (
            <ul className="max-h-72 divide-y overflow-y-auto rounded-md border">
              {matches.length === 0 && <li className="p-3 text-center text-sm text-muted-foreground">No matching entities</li>}
              {matches.slice(0, LIMIT).map(e => row(e.entity_id, false))}
              {matches.length > LIMIT && <li className="p-3 text-center text-xs text-muted-foreground">{matches.length - LIMIT} more: type to narrow it down</li>}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
