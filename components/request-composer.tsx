"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, LoaderCircle, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { BLOOD_GROUPS } from "@/lib/domain";
import type { IntakeResult } from "@/lib/intake";
import { karachiDateTimeToIso, toKarachiDateTimeInput } from "@/lib/time";

type Hospital = { id: string; name: string };

export function RequestComposer({ hospitals }: { hospitals: Hospital[] }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [parsed, setParsed] = useState<IntakeResult | null>(null);
  const [busy, setBusy] = useState(false);

  async function parseMessage() {
    setBusy(true);
    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const result = (await response.json()) as IntakeResult & { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Could not parse this message.");
      const hospital = hospitals.find((item) => item.name === result.hospital_name);
      setParsed({ ...result, hospital_id: hospital?.id ?? null });
      toast.success(`Parsed with ${result.parsed_by === "llm" ? "language model" : "built-in rules"}. Please review every field.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not parse this message.");
    } finally {
      setBusy(false);
    }
  }

  async function createRequest(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!parsed) return;
    setBusy(true);
    const formData = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/requests", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          hospital_id: formData.get("hospital_id"),
          hospital_name: hospitals.find((item) => item.id === formData.get("hospital_id"))?.name,
          blood_group: formData.get("blood_group"),
          units_needed: Number(formData.get("units_needed")),
          needed_by: karachiDateTimeToIso(String(formData.get("needed_by"))),
          urgency: formData.get("urgency"),
          patient_name: formData.get("patient_name"),
          raw_text: text,
          parsed_by: parsed.parsed_by,
        }),
      });
      const result = (await response.json()) as { id?: string; error?: string; warning?: string };
      if (!response.ok || !result.id) throw new Error(result.error ?? "Request could not be created.");
      if (result.warning) toast.warning(result.warning);
      else toast.success("Request created; the agent is starting donor matching.");
      router.push(`/requests/${result.id}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Request could not be created.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_0.85fr]">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Sparkles size={19} className="text-red-700" /> Paste a WhatsApp message</CardTitle>
          <p className="text-sm text-[var(--muted-foreground)]">English, Urdu, or Roman Urdu. The parser never creates a request on its own.</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <label htmlFor="request-message" className="sr-only">Blood request message</label>
          <Textarea
            id="request-message"
            rows={7}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="B- chahiye, Lady Reading Hospital, kal subah 10 baje, 2 bottles"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[var(--muted-foreground)]">We’ll show the parsed details for confirmation before contacting anyone.</p>
            <Button type="button" onClick={parseMessage} disabled={busy || text.trim().length < 8}>
              {busy ? <LoaderCircle className="animate-spin" size={16} /> : <Sparkles size={16} />}
              Parse message
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Check size={19} className="text-red-700" /> Review & confirm</CardTitle>
          <p className="text-sm text-[var(--muted-foreground)]">Edit any field that needs correction, then create the request.</p>
        </CardHeader>
        <CardContent>
          {!parsed ? (
            <div className="grid min-h-64 place-items-center rounded-xl border border-dashed border-[var(--border)] p-6 text-center text-sm text-[var(--muted-foreground)]">
              Parsed request details will appear here.
            </div>
          ) : (
            <form onSubmit={createRequest} className="space-y-3">
              <label className="block space-y-1 text-sm font-medium">Blood group
                <select name="blood_group" defaultValue={parsed.blood_group} className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--card)] px-3">{BLOOD_GROUPS.map((group) => <option key={group}>{group}</option>)}</select>
              </label>
              <label className="block space-y-1 text-sm font-medium">Hospital
                <select name="hospital_id" defaultValue={parsed.hospital_id ?? ""} required className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--card)] px-3"><option value="" disabled>Select hospital</option>{hospitals.map((hospital) => <option key={hospital.id} value={hospital.id}>{hospital.name}</option>)}</select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1 text-sm font-medium">Units needed
                  <Input name="units_needed" type="number" min="1" max="20" defaultValue={parsed.units_needed} required />
                </label>
                <label className="block space-y-1 text-sm font-medium">Urgency
                  <select name="urgency" defaultValue={parsed.urgency} className="h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--card)] px-2"><option value="critical">Critical · within 6h</option><option value="urgent">Urgent · within 24h</option><option value="scheduled">Scheduled</option></select>
                </label>
              </div>
              <label className="block space-y-1 text-sm font-medium">Needed by (Peshawar time)
                <Input name="needed_by" type="datetime-local" defaultValue={toKarachiDateTimeInput(parsed.needed_by)} required />
              </label>
              <label className="block space-y-1 text-sm font-medium">Patient name (optional)
                <Input name="patient_name" defaultValue={parsed.patient_name ?? ""} maxLength={100} />
              </label>
              <p className="rounded-lg bg-amber-50 p-3 text-xs leading-relaxed text-amber-900 dark:bg-amber-950 dark:text-amber-100">Confirm the blood group and hospital with the patient’s care team. Medical compatibility is enforced using deterministic rules.</p>
              <Button className="w-full" disabled={busy || hospitals.length === 0}>{busy ? "Creating…" : "Confirm & start matching"}</Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
