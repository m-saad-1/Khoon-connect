"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getBrowserSupabase } from "@/lib/supabase/browser";
import type { BloodGroup } from "@/lib/domain";

export function DonorProfile({
  donor,
  eligibility,
  donations,
}: {
  donor: { id: string; full_name: string; blood_group: BloodGroup; area: string; is_available: boolean; total_donations: number; last_donation_at: string | null };
  eligibility: { eligible: boolean; reasons: string[]; daysUntilEligible: number };
  donations: { id: string; created_at: string; status: string }[];
}) {
  const [available, setAvailable] = useState(donor.is_available);
  const [busy, setBusy] = useState(false);

  async function toggleAvailability() {
    const supabase = getBrowserSupabase();
    if (!supabase) {
      toast.error("Supabase is not configured.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.from("donors").update({ is_available: !available }).eq("id", donor.id);
    setBusy(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setAvailable(!available);
    toast.success(!available ? "You’re marked available to donate." : "You’re paused and won’t receive requests.");
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[0.8fr_1.2fr]">
      <div className="space-y-6">
        <Card>
          <CardHeader><CardTitle>Your donor profile</CardTitle></CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{donor.full_name}</p>
            <p className="mt-1 text-sm text-[var(--muted-foreground)]">{donor.area} · {donor.blood_group}</p>
            <div className="mt-5 flex items-center justify-between rounded-xl bg-[var(--muted)] p-4">
              <div><p className="font-semibold">Available for requests</p><p className="text-xs text-[var(--muted-foreground)]">You can change this anytime.</p></div>
              <button type="button" aria-pressed={available} aria-label="Toggle donor availability" onClick={toggleAvailability} disabled={busy} className={`relative h-7 w-12 rounded-full transition ${available ? "bg-emerald-600" : "bg-stone-400"}`}><span className={`absolute top-1 size-5 rounded-full bg-white transition ${available ? "left-6" : "left-1"}`} /></button>
            </div>
            <div className="mt-5 rounded-xl border border-[var(--border)] p-4">
              <p className="text-sm text-[var(--muted-foreground)]">Eligibility</p>
              <p className="mt-1 text-lg font-bold">{eligibility.eligible ? "Eligible to donate" : `You can donate again in ${eligibility.daysUntilEligible} days`}</p>
              {eligibility.reasons.length > 0 && <p className="mt-1 text-xs text-[var(--muted-foreground)]">{eligibility.reasons.join(" · ")}</p>}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Your impact</CardTitle></CardHeader>
          <CardContent><p className="text-3xl font-bold text-red-700">{donor.total_donations}</p><p className="text-sm text-[var(--muted-foreground)]">recorded donations. Your generosity helps families plan the next transfusion with confidence.</p></CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader><CardTitle>Donation history</CardTitle><p className="text-sm text-[var(--muted-foreground)]">Your completed appointments and outcomes.</p></CardHeader>
        <CardContent>{donations.length === 0 ? <p className="text-sm text-[var(--muted-foreground)]">No donation history yet. Thank you for joining the donor community.</p> : <ol className="space-y-3">{donations.map((item) => <li key={item.id} className="flex items-center justify-between rounded-xl border border-[var(--border)] p-4"><span><strong>Donation appointment</strong><time className="mt-1 block text-xs text-[var(--muted-foreground)]">{new Date(item.created_at).toLocaleDateString("en-PK", { timeZone: "Asia/Karachi", dateStyle: "long" })}</time></span><Badge tone={item.status === "donated" ? "success" : "muted"}>{item.status}</Badge></li>)}</ol>}</CardContent>
      </Card>
    </div>
  );
}
