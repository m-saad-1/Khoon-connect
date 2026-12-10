"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, Clock3, Play, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatKarachiTime } from "@/lib/time";
import type { OutreachStatus, RequestStatus } from "@/lib/domain";
import { getBrowserSupabase } from "@/lib/supabase/browser";

export interface RequestDetailData {
  id: string;
  status: RequestStatus;
  units_needed: number;
  units_confirmed: number;
  units_donated: number;
  wave_deadline: string | null;
  current_wave: number;
  current_radius_km: number;
  urgency: string;
  needed_by: string;
}

export interface OutreachRow {
  id: string;
  donor_id: string;
  donor_name: string;
  area: string;
  wave: number;
  status: OutreachStatus;
  score: number;
  reason: string;
}

type EventRow = { id: string; title: string; detail: string; created_at: string };

export function RequestDetailClient({
  request,
  outreach,
  events,
}: {
  request: RequestDetailData;
  outreach: OutreachRow[];
  events: EventRow[];
}) {
  const router = useRouter();
  const [clock, setClock] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const confirmedPercent = Math.min(100, (request.units_confirmed / request.units_needed) * 100);
  const donatedPercent = Math.min(100, (request.units_donated / request.units_needed) * 100);
  const waves = useMemo(
    () => [...new Set(outreach.map((item) => item.wave))].sort((a, b) => a - b),
    [outreach],
  );

  useEffect(() => {
    if (!request.wave_deadline) return;
    const timer = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [request.wave_deadline]);
  const seconds =
    request.wave_deadline && clock !== null
      ? Math.max(0, Math.ceil((new Date(request.wave_deadline).getTime() - clock) / 1000))
      : null;

  useEffect(() => {
    const supabase = getBrowserSupabase();
    if (!supabase) return;
    const channel = supabase
      .channel(`request-${request.id}-live`)
      .on("postgres_changes", { event: "*", schema: "public", table: "blood_requests", filter: `id=eq.${request.id}` }, () => router.refresh())
      .on("postgres_changes", { event: "*", schema: "public", table: "outreach", filter: `request_id=eq.${request.id}` }, () => router.refresh())
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "agent_events", filter: `request_id=eq.${request.id}` }, () => router.refresh())
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [request.id, router]);

  async function action(path: string, body?: unknown, success?: string) {
    setBusy(true);
    try {
      const response = await fetch(path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      const result = (await response.json()) as { error?: string; processed?: number };
      if (!response.ok) throw new Error(result.error ?? "Action failed.");
      toast.success(success ?? (result.processed === undefined ? "Updated." : `Agent checked ${result.processed} item(s).`));
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Action failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
      <div className="space-y-6">
        <Card>
          <CardHeader className="flex flex-row items-start justify-between">
            <div><CardTitle>Donation progress</CardTitle><p className="mt-1 text-sm text-[var(--muted-foreground)]">Confirmed donors stop further outreach once enough units respond.</p></div>
            <Badge tone={request.status === "needs_human" ? "danger" : request.status === "confirmed" || request.status === "fulfilled" ? "success" : "warning"}>{request.status.replaceAll("_", " ")}</Badge>
          </CardHeader>
          <CardContent>
            <div className="grid gap-5 sm:grid-cols-2">
              <div><div className="flex justify-between text-sm"><span>Units confirmed</span><strong>{request.units_confirmed} / {request.units_needed}</strong></div><div className="mt-2 h-2 rounded-full bg-[var(--muted)]"><div className="h-full rounded-full bg-red-600 transition-all" style={{ width: `${confirmedPercent}%` }} /></div></div>
              <div><div className="flex justify-between text-sm"><span>Units donated</span><strong>{request.units_donated} / {request.units_needed}</strong></div><div className="mt-2 h-2 rounded-full bg-[var(--muted)]"><div className="h-full rounded-full bg-emerald-600 transition-all" style={{ width: `${donatedPercent}%` }} /></div></div>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <Button onClick={() => action("/api/agent/tick", undefined, "Agent checked for requests to process.")} disabled={busy}><Play size={15} /> Run agent now</Button>
              {!["fulfilled", "cancelled", "expired"].includes(request.status) && <Button variant="outline" onClick={() => {
                if (window.confirm("Cancel this request and stop pending donor outreach?")) void action(`/api/requests/${request.id}/cancel`, undefined, "Request cancelled.");
              }} disabled={busy}><X size={15} /> Cancel request</Button>}
            </div>
            {seconds !== null && request.status === "outreach" && <p className="mt-4 flex items-center gap-2 text-sm text-[var(--muted-foreground)]"><Clock3 size={15} /> Next escalation in <strong>{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</strong> · {request.current_radius_km} km radius</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Donor outreach</CardTitle><p className="mt-1 text-sm text-[var(--muted-foreground)]">{outreach.length} donors contacted in {waves.length} wave{waves.length === 1 ? "" : "s"}.</p></CardHeader>
          <CardContent>
            {waves.length === 0 ? <p className="text-sm text-[var(--muted-foreground)]">The agent has not started an outreach wave yet.</p> : (
              <div className="space-y-5">
                {waves.map((wave) => (
                  <section key={wave}>
                    <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--muted-foreground)]">Wave {wave}</h3>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[600px] text-left text-sm">
                        <thead><tr className="border-b border-[var(--border)] text-xs text-[var(--muted-foreground)]"><th className="pb-2">Donor</th><th className="pb-2">Score</th><th className="pb-2">Decision reason</th><th className="pb-2">Status</th><th className="pb-2">Outcome</th></tr></thead>
                        <tbody>{outreach.filter((item) => item.wave === wave).map((item) => (
                          <tr key={item.id} className="border-b border-[var(--border)] last:border-0">
                            <td className="py-3"><strong>{item.donor_name}</strong><span className="block text-xs text-[var(--muted-foreground)]">{item.area}</span></td>
                            <td className="py-3">{item.score}/100</td><td className="max-w-52 py-3 text-xs text-[var(--muted-foreground)]">{item.reason}</td>
                            <td className="py-3"><Badge tone={item.status === "accepted" || item.status === "donated" ? "success" : item.status === "declined" || item.status === "no_show" ? "muted" : "warning"}>{item.status.replaceAll("_", " ")}</Badge></td>
                            <td className="py-3">{item.status === "accepted" ? <div className="flex gap-1"><Button size="sm" onClick={() => action(`/api/requests/${request.id}/donation`, { outreach_id: item.id, outcome: "donated" }, "Donation recorded.")} disabled={busy}><Check size={13} /> Donated</Button><Button size="sm" variant="outline" onClick={() => action(`/api/requests/${request.id}/donation`, { outreach_id: item.id, outcome: "no_show" }, "No-show recorded.")} disabled={busy}><AlertTriangle size={13} /> No show</Button></div> : "—"}</td>
                          </tr>
                        ))}</tbody>
                      </table>
                    </div>
                  </section>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader><CardTitle>Agent timeline</CardTitle><p className="mt-1 text-sm text-[var(--muted-foreground)]">Every decision has an explanation.</p></CardHeader>
        <CardContent>
          {events.length === 0 ? <p className="text-sm text-[var(--muted-foreground)]">No agent events for this request yet.</p> : <ol className="space-y-4">{events.map((event) => <li key={event.id} className="border-l-2 border-red-200 pl-4 dark:border-red-900"><p className="text-sm font-semibold">{event.title}</p><p className="mt-1 text-sm text-[var(--muted-foreground)]">{event.detail}</p><time className="mt-1 block text-xs text-[var(--muted-foreground)]">{formatKarachiTime(event.created_at)}</time></li>)}</ol>}
        </CardContent>
      </Card>
    </div>
  );
}
