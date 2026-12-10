import Link from "next/link";
import { CalendarClock, HeartPulse } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { PageTitle } from "@/components/page-title";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { getServerSupabase } from "@/lib/supabase/server";
import { formatKarachiTime } from "@/lib/time";

export default async function PatientsPage() {
  const supabase = await getServerSupabase();
  const { data, error } = supabase
    ? await supabase.from("patients").select("id,full_name,blood_group,condition,transfusion_interval_days,units_per_transfusion,next_transfusion_at,hospital_id").order("next_transfusion_at")
    : { data: [], error: null };
  const { data: hospitals } = supabase
    ? await supabase.from("hospitals").select("id,name")
    : { data: [] };
  const hospitalMap = new Map((hospitals ?? []).map((hospital) => [hospital.id, hospital.name]));

  return (
    <>
      <PageTitle eyebrow="Recurring care" title="Thalassemia patients" description="Plan fair, reliable donor rotations ahead of each transfusion." />
      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-sm text-red-800">{error.message}</p>}
      {!supabase ? <Card><CardContent className="p-6 text-sm text-[var(--muted-foreground)]">Connect Supabase to load patient rotation schedules.</CardContent></Card> : data?.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.map((patient) => (
            <Link key={patient.id} href={`/patients/${patient.id}`} className="block rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-red-600">
              <Card className="h-full transition hover:-translate-y-0.5 hover:shadow-md">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between"><span className="grid size-10 place-items-center rounded-xl bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-200"><HeartPulse size={19} /></span><Badge tone="default">{patient.blood_group}</Badge></div>
                  <h2 className="mt-4 font-semibold">{patient.full_name}</h2>
                  <p className="mt-1 text-sm text-[var(--muted-foreground)]">{hospitalMap.get(patient.hospital_id) ?? "Hospital"} · {patient.condition}</p>
                  <div className="mt-4 flex items-center justify-between border-t border-[var(--border)] pt-4 text-xs text-[var(--muted-foreground)]"><span className="flex items-center gap-1"><CalendarClock size={14} /> Next transfusion</span><strong className="text-[var(--foreground)]">{formatKarachiTime(patient.next_transfusion_at, { timeStyle: undefined })}</strong></div>
                  <p className="mt-2 text-xs text-[var(--muted-foreground)]">Every {patient.transfusion_interval_days} days · {patient.units_per_transfusion} units</p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      ) : <EmptyState title="No patients added yet" description="Thalassemia patients and their recurring transfusion plans will appear here after seed data is applied." /> }
    </>
  );
}
