import { notFound } from "next/navigation";
import { CalendarDays } from "lucide-react";
import { PatientActions } from "@/components/patient-actions";
import { PageTitle } from "@/components/page-title";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/empty-state";
import { getServerSupabase } from "@/lib/supabase/server";
import { formatKarachiTime } from "@/lib/time";

export default async function PatientPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await getServerSupabase();
  if (!supabase) return <PageTitle title="Patient rotation" description="Connect Supabase to load this schedule." />;
  const { data: patient, error } = await supabase.from("patients").select("*").eq("id", id).maybeSingle();
  if (error || !patient) notFound();
  const [{ data: hospital }, { data: slots, error: slotError }] = await Promise.all([
    supabase.from("hospitals").select("name,area").eq("id", patient.hospital_id).maybeSingle(),
    supabase.from("rotation_slots").select("id,scheduled_for,unit_index,primary_donor_id,backup_donor_ids,status").eq("patient_id", id).order("scheduled_for").order("unit_index"),
  ]);
  const donorIds = [...new Set((slots ?? []).flatMap((slot) => [slot.primary_donor_id, ...slot.backup_donor_ids]).filter((donorId): donorId is string => donorId !== null))];
  const { data: donors } = donorIds.length ? await supabase.from("donors").select("id,full_name").in("id", donorIds) : { data: [] };
  const names = new Map((donors ?? []).map((donor) => [donor.id, donor.full_name]));
  const slotsByDate = new Map<string, typeof slots>();
  for (const slot of slots ?? []) {
    const key = slot.scheduled_for.slice(0, 10);
    const current = slotsByDate.get(key) ?? [];
    current.push(slot);
    slotsByDate.set(key, current);
  }
  return (
    <>
      <PageTitle
        eyebrow="Patient rotation"
        title={patient.full_name}
        description={`${patient.condition} · ${hospital?.name ?? "Hospital"}${hospital?.area ? `, ${hospital.area}` : ""} · ${patient.blood_group}`}
        action={<PatientActions patientId={patient.id} />}
      />
      {slotError && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-sm text-red-800">{slotError.message}</p>}
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card><CardContent className="p-5"><p className="text-sm text-[var(--muted-foreground)]">Next transfusion</p><p className="mt-2 font-semibold">{formatKarachiTime(patient.next_transfusion_at)}</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="text-sm text-[var(--muted-foreground)]">Interval</p><p className="mt-2 font-semibold">Every {patient.transfusion_interval_days} days</p></CardContent></Card>
        <Card><CardContent className="p-5"><p className="text-sm text-[var(--muted-foreground)]">Units per visit</p><p className="mt-2 font-semibold">{patient.units_per_transfusion} units</p></CardContent></Card>
      </div>
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><CalendarDays size={18} className="text-red-700" /> Rotation calendar · next 120 days</CardTitle><p className="text-sm text-[var(--muted-foreground)]">Fair donor rotation with one primary and two backups per unit.</p></CardHeader>
        <CardContent>
          {slotsByDate.size === 0 ? <EmptyState title="No rotation planned" description="Plan a rotation to assign eligible donors for upcoming transfusion dates." /> : (
            <div className="space-y-4">
              {[...slotsByDate.entries()].map(([date, dateSlots]) => (
                <section key={date} className="rounded-xl border border-[var(--border)] p-4">
                  <h2 className="font-semibold">{formatKarachiTime(`${date}T09:00:00+05:00`, { timeStyle: undefined })}</h2>
                  <div className="mt-3 grid gap-3 md:grid-cols-2">
                    {dateSlots?.map((slot) => (
                      <div key={slot.id} className="rounded-lg bg-[var(--muted)] p-3 text-sm">
                        <div className="flex items-center justify-between"><strong>Unit {slot.unit_index}</strong><Badge tone={slot.primary_donor_id ? "success" : "warning"}>{slot.status}</Badge></div>
                        <p className="mt-2">Primary: {slot.primary_donor_id ? names.get(slot.primary_donor_id) ?? "Assigned donor" : "Unassigned"}</p>
                        <p className="mt-1 text-xs text-[var(--muted-foreground)]">Backups: {slot.backup_donor_ids.map((donorId) => names.get(donorId) ?? "Assigned donor").join(", ") || "None available"}</p>
                      </div>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
