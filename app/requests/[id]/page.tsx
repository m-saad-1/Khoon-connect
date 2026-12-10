import Link from "next/link";
import { notFound } from "next/navigation";
import { PageTitle } from "@/components/page-title";
import { RequestDetailClient } from "@/components/request-detail-client";
import { getServerSupabase } from "@/lib/supabase/server";

export default async function RequestPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await getServerSupabase();
  if (!supabase) {
    return <><PageTitle title="Request details" /><p className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">Connect Supabase to load this request.</p></>;
  }
  const { data: request, error } = await supabase
    .from("blood_requests")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error || !request) notFound();

  const [{ data: hospital }, { data: outreach }, { data: events }] =
    await Promise.all([
      supabase.from("hospitals").select("name,area").eq("id", request.hospital_id).maybeSingle(),
      supabase.from("outreach").select("id,donor_id,wave,status,score,reason").eq("request_id", id).order("wave").order("score", { ascending: false }),
      supabase.from("agent_events").select("id,title,detail,created_at").eq("request_id", id).order("created_at", { ascending: false }),
    ]);
  const donorIds = [...new Set((outreach ?? []).map((item) => item.donor_id))];
  const { data: donorRows } = donorIds.length
    ? await supabase.from("donors").select("id,full_name,area").in("id", donorIds)
    : { data: [] };
  const donorById = new Map((donorRows ?? []).map((donor) => [donor.id, donor]));
  const outreachRows = (outreach ?? []).map((item) => ({
    ...item,
    donor_name: donorById.get(item.donor_id)?.full_name ?? "Donor",
    area: donorById.get(item.donor_id)?.area ?? "Peshawar",
  }));
  const data = {
    id: request.id,
    status: request.status,
    units_needed: request.units_needed,
    units_confirmed: request.units_confirmed,
    units_donated: request.units_donated,
    wave_deadline: request.wave_deadline,
    current_wave: request.current_wave,
    current_radius_km: request.current_radius_km,
    urgency: request.urgency,
    needed_by: request.needed_by,
  };
  return (
    <>
      <PageTitle
        eyebrow={`Request · ${request.id.slice(0, 8)}`}
        title={`${request.blood_group} blood · ${request.units_needed} unit${request.units_needed === 1 ? "" : "s"}`}
        description={`${hospital?.name ?? "Hospital"}${hospital?.area ? ` · ${hospital.area}` : ""} · Needed by ${new Date(request.needed_by).toLocaleString("en-PK", { timeZone: "Asia/Karachi" })}`}
        action={<Link href="/dashboard" className="text-sm font-semibold text-red-700 hover:underline">Back to dashboard</Link>}
      />
      <RequestDetailClient request={data} outreach={outreachRows} events={events ?? []} />
    </>
  );
}
