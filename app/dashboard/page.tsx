import Link from "next/link";
import {
  ArrowUpRight,
  CircleAlert,
  Clock3,
  Droplets,
  HeartPulse,
  Plus,
  Users,
} from "lucide-react";
import { PageTitle } from "@/components/page-title";
import { LiveActivityFeed } from "@/components/live-activity-feed";
import { HospitalMap } from "@/components/map/hospital-map";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/empty-state";
import { getServerSupabase } from "@/lib/supabase/server";
import { formatKarachiTime } from "@/lib/time";

const statIcons = [Droplets, Users, HeartPulse, Clock3] as const;

export default async function DashboardPage() {
  const supabase = await getServerSupabase();
  if (!supabase) {
    return (
      <>
        <PageTitle eyebrow="Coordinator workspace" title="Good day" description="Your Peshawar blood coordination overview." action={<Link href="/requests/new" className="inline-flex h-10 items-center gap-2 rounded-xl bg-red-700 px-4 text-sm font-semibold text-white hover:bg-red-800"><Plus size={16} /> New request</Link>} />
        <Card><CardContent className="p-6 text-sm text-[var(--muted-foreground)]">Connect a Supabase project in .env.local to load live requests, donors, and agent events.</CardContent></Card>
      </>
    );
  }
  const [
    { data: requests, error: requestsError },
    { count: donorCount },
    { data: events, error: eventsError },
    { data: hospitals, error: hospitalsError },
    { data: donors, error: donorsError },
    { data: stats, error: statsError },
  ] = await Promise.all([
    supabase
      .from("blood_requests")
      .select("id,blood_group,units_needed,units_confirmed,units_donated,urgency,needed_by,status,hospital_id,created_at")
      .order("created_at", { ascending: false })
      .limit(12),
    supabase.from("donors").select("id", { count: "exact", head: true }),
    supabase.from("agent_events").select("id,title,detail,type,created_at").order("created_at", { ascending: false }).limit(15),
    supabase.from("hospitals_public").select("id,name,area,latitude,longitude"),
    supabase.from("donors_public").select("first_name,blood_group,area,latitude,longitude").limit(100),
    supabase.rpc("get_public_stats"),
  ]);
  const requestRows = requests ?? [];
  const needsHuman = requestRows.filter((request) => request.status === "needs_human");
  const active = requestRows.filter((request) => !["fulfilled", "cancelled", "expired"].includes(request.status));
  const hospitalNames = new Map((hospitals ?? []).map((hospital) => [hospital.id, hospital.name]));
  const dataErrors = [eventsError, hospitalsError, donorsError, statsError].filter((error) => error !== null);
  const statValues = [
    { label: "Registered donors", value: donorCount ?? 0, note: "Available in the network" },
    { label: "Open requests", value: active.length, note: "Currently being coordinated" },
    { label: "Requests fulfilled", value: stats?.[0]?.fulfilled ?? 0, note: "Donations completed" },
    { label: "Avg. confirmation", value: stats?.[0]?.avg_minutes_to_confirm ? `${Math.round(stats[0].avg_minutes_to_confirm)}m` : "—", note: "From request to donor reply" },
  ];
  const hospitalMap = (hospitals ?? []).map((hospital) => ({
    name: hospital.name,
    area: hospital.area,
    latitude: hospital.latitude ?? 34.0151,
    longitude: hospital.longitude ?? 71.5249,
  }));
  const publicDonors = (donors ?? []).map((donor) => ({
    ...donor,
    latitude: donor.latitude,
    longitude: donor.longitude,
  }));
  return (
    <>
      <PageTitle
        eyebrow="Coordinator workspace"
        title="Good day"
        description="Here’s what’s happening across your donor network."
        action={<Link href="/requests/new" className="inline-flex h-10 items-center gap-2 rounded-xl bg-red-700 px-4 text-sm font-semibold text-white hover:bg-red-800"><Plus size={16} /> New request</Link>}
      />
      {requestsError && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-sm text-red-800">{requestsError.message}</p>}
      {dataErrors.map((error) => <p key={error.message} role="alert" className="mb-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error.message}</p>)}
      {needsHuman.length > 0 && (
        <Link href={`/requests/${needsHuman[0].id}`} className="mb-5 flex items-center gap-3 rounded-2xl border border-red-300 bg-red-50 p-4 text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-100">
          <CircleAlert className="shrink-0" />
          <span><strong>{needsHuman.length} request{needsHuman.length > 1 ? "s" : ""} need human help.</strong> All donor waves were exhausted; open the request to coordinate manually.</span>
          <ArrowUpRight className="ml-auto shrink-0" />
        </Link>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statValues.map((stat, index) => {
          const Icon = statIcons[index];
          return (
            <Card key={stat.label}>
              <CardContent className="flex items-start justify-between p-5">
                <div><p className="text-sm text-[var(--muted-foreground)]">{stat.label}</p><p className="mt-2 text-3xl font-bold">{stat.value}</p><p className="mt-1 text-xs text-[var(--muted-foreground)]">{stat.note}</p></div>
                <span className="grid size-10 place-items-center rounded-xl bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-200"><Icon size={20} /></span>
              </CardContent>
            </Card>
          );
        })}
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.3fr_0.7fr]">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div><CardTitle>Open requests</CardTitle><p className="mt-1 text-sm text-[var(--muted-foreground)]">Live status across the donor network</p></div>
            <Link href="/requests/new" className="text-sm font-semibold text-red-700 hover:underline">Create request</Link>
          </CardHeader>
          <CardContent>
            {active.length === 0 ? (
              <EmptyState title="No open requests" description="New blood requests and their agent progress will appear here." action={<Link href="/requests/new" className="font-semibold text-red-700 hover:underline">Create a request</Link>} />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead><tr className="border-b border-[var(--border)] text-xs text-[var(--muted-foreground)]"><th className="pb-3 font-medium">Request</th><th className="pb-3 font-medium">Hospital</th><th className="pb-3 font-medium">Progress</th><th className="pb-3 font-medium">Needed by</th><th className="pb-3 font-medium">Status</th></tr></thead>
                  <tbody>
                    {active.map((request) => (
                      <tr key={request.id} className="border-b border-[var(--border)] last:border-0">
                        <td className="py-3"><Link href={`/requests/${request.id}`} className="font-semibold hover:text-red-700">{request.blood_group} · {request.units_needed} units</Link><p className="text-xs text-[var(--muted-foreground)]">{request.urgency}</p></td>
                        <td className="py-3 text-[var(--muted-foreground)]">{hospitalNames.get(request.hospital_id) ?? "Hospital"}</td>
                        <td className="py-3">{request.units_confirmed}/{request.units_needed} confirmed</td>
                        <td className="py-3 text-xs">{formatKarachiTime(request.needed_by)}</td>
                        <td className="py-3"><Badge tone={request.status === "needs_human" ? "danger" : request.status === "confirmed" ? "success" : "warning"}>{request.status.replaceAll("_", " ")}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
        <LiveActivityFeed initialEvents={events ?? []} />
      </div>
      <Card className="mt-6">
        <CardHeader><CardTitle>Peshawar donor network</CardTitle><p className="mt-1 text-sm text-[var(--muted-foreground)]">Hospital sites and approximate, masked donor locations.</p></CardHeader>
        <CardContent>
          {hospitalMap.length === 0 ? (
            <EmptyState title="Map data unavailable" description="Hospitals and donor areas appear once your Supabase project is seeded." />
          ) : (
            <div className="h-96 overflow-hidden rounded-2xl"><HospitalMap hospitals={hospitalMap} donors={publicDonors} /></div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
