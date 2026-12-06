"use client";

import { useEffect, useState } from "react";
import { Trash } from "lucide-react";
import { api } from "@/lib/api";
import { StatePill } from "./EntityPicker";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { User } from "@/context/AuthContext";
import type { UnifiWlan } from "./FamilySection";

export interface QueueItem { id: number; user: string; user_id: number; task_type: string; status: string; target_state: number | null; attempts: number }

export default function WifiSection({ controlMethod, methodLabel, wlans, wlansError, users, queue, onDeleteQueue }: {
  controlMethod: string;
  methodLabel: string;
  wlans: UnifiWlan[];
  wlansError: boolean;
  users: User[];
  queue: QueueItem[];
  onDeleteQueue: (id: number) => void;
}) {
  return (
    <div>
      <div className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight">Wi-Fi and queue</h1>
        <p className="mt-1 text-sm text-muted-foreground">Switching with: {methodLabel}</p>
      </div>

      {controlMethod === "unifi" && (
        <Card className="mb-4">
          <div className="flex items-center justify-between border-b px-4 py-3">
            <h2 className="text-sm font-semibold">UniFi networks</h2>
            <span className="text-xs text-muted-foreground">{wlansError ? "Can't reach UniFi" : `${wlans.filter(w => w.enabled).length} of ${wlans.length} on`}</span>
          </div>
          <ul className="px-4">
            {wlans.length === 0 && <li className="py-5 text-center text-sm text-muted-foreground">{wlansError ? "No data from UniFi yet." : "No Wi-Fi networks returned."}</li>}
            {[...wlans].sort((a, b) => a.name.localeCompare(b.name)).map(w => {
              const assigned = users.filter(u => u.unifi_wlan_id === w.id || (!!u.unifi_wlan_name && u.unifi_wlan_name.trim().toLowerCase() === w.name.trim().toLowerCase()));
              return (
                <li key={w.id} className="flex min-h-[48px] items-center gap-3 border-b py-2 text-sm last:border-0">
                  <span className="min-w-0 flex-1 font-medium">{w.name}{w.hidden && <span className="ml-2 text-xs text-muted-foreground">(hidden)</span>}
                    <span className="block text-xs font-normal text-muted-foreground">{assigned.length ? assigned.map(u => u.name).join(", ") : "Not assigned"}</span>
                  </span>
                  <span className={`pill pill-dot ${w.enabled ? "pill-ok" : "pill-off"}`}>{w.enabled ? "On" : "Off"}</span>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {controlMethod === "homeassistant" && <HaEntitiesCard users={users.filter(u => !u.is_admin)} />}

      <Card>
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h2 className="text-sm font-semibold">Queue</h2>
          <span className="text-xs text-muted-foreground">Changes run one at a time and retry if they fail</span>
        </div>
        <ul className="px-4">
          {queue.length === 0 && <li className="py-6 text-center text-sm text-muted-foreground">Nothing waiting.</li>}
          {queue.map(q => (
            <li key={q.id} className="flex min-h-[48px] items-center gap-3 border-b py-2 text-sm last:border-0">
              <span className="flex-1">Turn Wi-Fi <b className="font-medium">{q.target_state ? "on" : "off"}</b> for <b className="font-medium">{q.user}</b>
                {q.attempts > 0 && <span className="block text-xs text-muted-foreground">Tried {q.attempts} time{q.attempts === 1 ? "" : "s"}</span>}
              </span>
              <span className={`pill pill-dot ${q.status === "active" ? "pill-info" : q.status === "pending" ? "pill-wait" : "pill-off"}`}>{q.status === "active" ? "Running" : q.status === "pending" ? "Waiting" : "Retrying"}</span>
              {q.status !== "active" && (
                <Button variant="ghost" className="tap w-11 px-0 text-muted-foreground" aria-label={`Cancel the change for ${q.user}`} onClick={() => onDeleteQueue(q.id)}>
                  <Trash className="h-4 w-4" />
                </Button>
              )}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

interface Status { enabled: boolean | null; mixed?: boolean; source: string; reason?: string; detail?: { entities?: { entity_id: string; name: string; state: string }[] } }

// Each child's Home Assistant entities with their live state (refreshed every 5 s).
function HaEntitiesCard({ users }: { users: User[] }) {
  const [status, setStatus] = useState<Record<number, Status | null>>({});
  const ids = users.map(u => u.user_id).join(",");

  useEffect(() => {
    let live = true;
    const load = async () => {
      const list = await Promise.all(users.map(u => api(`/api/wifi/status?user_id=${u.user_id}`).then(r => (r.ok ? r.json() : null)).catch(() => null)));
      if (!live) return;
      const next: Record<number, Status | null> = {};
      users.forEach((u, i) => { next[u.user_id] = list[i]; });
      setStatus(next);
    };
    load();
    const t = setInterval(load, 5000);
    return () => { live = false; clearInterval(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids]);

  return (
    <Card className="mb-4">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <h2 className="text-sm font-semibold">Home Assistant switches</h2>
        <span className="text-xs text-muted-foreground">Live</span>
      </div>
      <ul className="px-4">
        {users.length === 0 && <li className="py-5 text-center text-sm text-muted-foreground">No children yet.</li>}
        {users.map(u => {
          const st = status[u.user_id];
          const entities = st?.detail?.entities || u.ha_entities.map(id => ({ entity_id: id, name: id, state: "" }));
          return (
            <li key={u.user_id} className="border-b py-3 text-sm last:border-0">
              <div className="flex items-center gap-2 font-medium">
                <span className="flex-1">{u.name}</span>
                {st && st.source === "live" && (st.mixed ? <span className="pill pill-dot pill-wait">Partly on</span>
                  : <span className={`pill pill-dot ${st.enabled ? "pill-ok" : "pill-off"}`}>{st.enabled ? "On" : "Off"}</span>)}
              </div>
              {u.ha_entities.length === 0
                ? <p className="mt-1 text-xs text-muted-foreground">Nothing chosen. Pick switches under Family → Edit.</p>
                : (
                  <ul className="mt-1.5 grid gap-1">
                    {entities.map(e => (
                      <li key={e.entity_id} className="flex min-h-[32px] items-center gap-2">
                        <span className="min-w-0 flex-1 truncate text-xs"><span className="text-foreground">{e.name}</span> <span className="text-muted-foreground">{e.entity_id !== e.name ? e.entity_id : ""}</span></span>
                        {e.state && <StatePill state={e.state} />}
                      </li>
                    ))}
                  </ul>
                )}
              {st?.reason && st.source !== "live" && u.ha_entities.length > 0 && <p className="mt-1 text-xs text-muted-foreground">{st.reason}</p>}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
