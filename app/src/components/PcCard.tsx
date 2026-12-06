"use client";

import { useCallback, useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { api, post } from "@/lib/api";

interface PcStatus {
  available: boolean;
  allowed?: boolean;
  reason?: string | null;
  locked?: boolean | null;
  unlockedByMyChores?: boolean;
  byParent?: boolean;
  lockWhenTimeEnds?: boolean;
}

// The child's "Unlock my PC" card. A parent viewing it gets "Unlock now" and "Lock now".
export default function PcCard({ userId, self, name }: { userId: number; self: boolean; name: string }) {
  const { toast } = useToast();
  const [pc, setPc] = useState<PcStatus | null>(null);
  const [busy, setBusy] = useState<null | "unlock" | "lock">(null);

  const load = useCallback(async () => {
    try {
      const r = await api(`/api/pc/status?user_id=${userId}`);
      setPc(r.ok ? await r.json() : null);
    } catch { /* keep the last status while offline */ }
  }, [userId]);

  useEffect(() => {
    load();
    const t = setInterval(load, 10_000);
    return () => clearInterval(t);
  }, [load]);

  async function act(action: "unlock" | "lock") {
    setBusy(action);
    try {
      const r = await post(`/api/pc/${action}`, { user_id: userId });
      const d = await r.json().catch(() => ({}));
      if (r.ok) {
        toast(action === "unlock"
          ? { title: self ? "Unlocking your PC" : `Unlocking ${name}'s PC`, description: "It should be ready in a few seconds." }
          : { title: d.already ? "It's already locked" : self ? "Your PC is locked" : `${name}'s PC is locked` });
      } else {
        toast({ title: d.error || (action === "unlock" ? "Couldn't unlock the PC" : "Couldn't lock the PC"), variant: "destructive" });
      }
    } catch {
      toast({ title: "Couldn't reach MyChores", description: "Check your connection and try again.", variant: "destructive" });
    } finally {
      setBusy(null);
      setTimeout(load, 1500);
    }
  }

  if (!pc?.available) return null;
  const unlocked = pc.locked === false || (pc.locked == null && pc.unlockedByMyChores);

  return (
    <Card className="p-5">
      <h2 className="mb-1 text-sm font-semibold text-muted-foreground">{self ? "My PC" : `${name}'s PC`}</h2>
      {pc.locked != null && (
        <p className="flex items-center gap-2 text-[15px] font-medium">
          <span className={`h-2 w-2 rounded-full ${pc.locked ? "bg-muted-foreground" : "bg-[hsl(var(--success))]"}`} aria-hidden="true" />
          {pc.locked ? "Locked" : "Unlocked"}
        </p>
      )}
      {pc.locked == null && (unlocked || self) && <p className="text-[15px] font-medium">{unlocked ? "Unlocked from MyChores" : "Unlock it here when it's PC time."}</p>}
      {!pc.allowed && <p className="mt-2 text-sm text-muted-foreground">{self ? pc.reason : `${pc.reason} Unlocking it as a parent skips this, and it won't lock again by itself.`}</p>}
      {pc.allowed && pc.lockWhenTimeEnds && <p className="mt-2 text-sm text-muted-foreground">{self ? "It locks again when your time is up." : "It locks again when their time is up."}</p>}

      {self ? (
        <>
          <Button className="mt-4 h-12 w-full text-[15px]" variant={pc.allowed ? "default" : "outline"} onClick={() => act("unlock")} disabled={!pc.allowed || !!busy}>
            {busy === "unlock" ? "Unlocking…" : "Unlock my PC"}
          </Button>
          {unlocked && <Button variant="ghost" className="tap mt-2 w-full" onClick={() => act("lock")} disabled={!!busy}>{busy === "lock" ? "Locking…" : "Lock it now"}</Button>}
        </>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button className="h-12 text-[15px]" onClick={() => act("unlock")} disabled={!!busy}>{busy === "unlock" ? "Unlocking…" : "Unlock now"}</Button>
          <Button variant="outline" className="h-12 text-[15px]" onClick={() => act("lock")} disabled={!!busy}>{busy === "lock" ? "Locking…" : "Lock now"}</Button>
        </div>
      )}
    </Card>
  );
}
