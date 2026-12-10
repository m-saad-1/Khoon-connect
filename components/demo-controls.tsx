"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, RotateCcw, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface DemoSettings {
  demo_mode: boolean;
  auto_simulate_replies: boolean;
  accept_probability: number;
}

export function DemoControls() {
  const router = useRouter();
  const [settings, setSettings] = useState<DemoSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/demo/settings")
      .then(async (response) => {
        const result = (await response.json()) as DemoSettings & { error?: string };
        if (!response.ok) throw new Error(result.error ?? "Could not load demo settings.");
        if (active) setSettings(result);
      })
      .catch((error: unknown) => toast.error(error instanceof Error ? error.message : "Could not load demo settings."))
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function save(next: DemoSettings) {
    setSettings(next);
    setBusy(true);
    try {
      const response = await fetch("/api/demo/settings", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(next),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not save settings.");
      toast.success("Demo settings saved.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save settings.");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function reset() {
    if (!window.confirm("Reset requests, outreach, messages, and agent history to the demo seed? This cannot be undone.")) return;
    setBusy(true);
    try {
      const response = await fetch("/api/demo/reset", { method: "POST" });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not reset demo data.");
      toast.success("Demo data was reset.");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not reset demo data.");
    } finally {
      setBusy(false);
    }
  }

  async function runScript() {
    setBusy(true);
    try {
      const response = await fetch("/api/requests", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          hospital_name: "Lady Reading Hospital",
          blood_group: "B-",
          units_needed: 2,
          needed_by: new Date(Date.now() + 4 * 3_600_000).toISOString(),
          urgency: "critical",
          parsed_by: "form",
          raw_text: "Demo: B- blood needed at Lady Reading Hospital, critical, 2 units",
        }),
      });
      const result = (await response.json()) as { id?: string; error?: string; warning?: string };
      if (!response.ok || !result.id) throw new Error(result.error ?? "Could not start scripted demo.");
      toast.success(result.warning ?? "Critical B− demo request started.");
      router.push(`/requests/${result.id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not start scripted demo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_0.8fr]">
      <Card>
        <CardHeader><CardTitle>Agent simulation</CardTitle><p className="text-sm text-[var(--muted-foreground)]">Tune reply simulation and wave timeouts for a live stage demo.</p></CardHeader>
        <CardContent className="space-y-5">
          {loading ? <div className="flex items-center gap-2 text-sm text-[var(--muted-foreground)]"><LoaderCircle className="animate-spin" size={16} /> Loading settings…</div> : !settings ? <p role="alert" className="text-sm text-red-700">Demo settings could not be loaded. Check Supabase configuration and coordinator permissions.</p> : (
            <>
              <label className="flex items-center justify-between gap-4 rounded-xl border border-[var(--border)] p-4"><span><strong className="block text-sm">Demo mode</strong><span className="text-xs text-[var(--muted-foreground)]">Shorten agent wave timeouts to 45 seconds.</span></span><input type="checkbox" checked={settings.demo_mode} disabled={busy} onChange={(event) => void save({ ...settings, demo_mode: event.target.checked })} className="size-5 accent-red-700" /></label>
              <label className="flex items-center justify-between gap-4 rounded-xl border border-[var(--border)] p-4"><span><strong className="block text-sm">Auto-simulate donor replies</strong><span className="text-xs text-[var(--muted-foreground)]">The agent accepts/declines sent messages using the probability below.</span></span><input type="checkbox" checked={settings.auto_simulate_replies} disabled={busy} onChange={(event) => void save({ ...settings, auto_simulate_replies: event.target.checked })} className="size-5 accent-red-700" /></label>
              <label className="block rounded-xl border border-[var(--border)] p-4"><span className="flex justify-between text-sm font-semibold"><span>Accept probability</span><span>{Math.round(settings.accept_probability * 100)}%</span></span><input aria-label="Accept probability" className="mt-4 w-full accent-red-700" type="range" min="0" max="1" step="0.05" value={settings.accept_probability} disabled={busy} onChange={(event) => setSettings({ ...settings, accept_probability: Number(event.target.value) })} onMouseUp={() => void save(settings)} onTouchEnd={() => void save(settings)} onKeyUp={() => void save(settings)} /><span className="mt-2 block text-xs text-[var(--muted-foreground)]">Applies to the next simulated reply run.</span></label>
            </>
          )}
        </CardContent>
      </Card>
      <div className="space-y-4">
        <Card><CardHeader><CardTitle>Run scripted demo</CardTitle><p className="text-sm text-[var(--muted-foreground)]">Create a critical B− request at Lady Reading Hospital and watch the live donor coordination flow.</p></CardHeader><CardContent><Button className="w-full" onClick={runScript} disabled={busy || loading}><Sparkles size={16} /> Start scripted demo</Button></CardContent></Card>
        <Card><CardHeader><CardTitle>Reset demo data</CardTitle><p className="text-sm text-[var(--muted-foreground)]">Remove transactions and restore the seeded demo requests. Patient and donor profiles remain.</p></CardHeader><CardContent><Button variant="destructive" className="w-full" onClick={reset} disabled={busy || loading}><RotateCcw size={16} /> Reset demo data</Button></CardContent></Card>
      </div>
    </div>
  );
}
