import { PageTitle } from "@/components/page-title";
import { SimulatorInbox } from "@/components/simulator-inbox";
import { getServerSupabase } from "@/lib/supabase/server";

export default async function SimulatorPage() {
  const supabase = await getServerSupabase();
  if (!supabase) return <><PageTitle eyebrow="Demo tool" title="Donor simulator" description="Connect Supabase to simulate donor replies through the real response flow." /><p className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">Supabase configuration is required for the simulator.</p></>;
  const { data: messages, error } = await supabase.from("messages").select("id,donor_id,request_id,body,channel,status,created_at").order("created_at", { ascending: false }).limit(200);
  const donorIds = [...new Set((messages ?? []).map((message) => message.donor_id))];
  const requestIds = [...new Set((messages ?? []).map((message) => message.request_id))];
  const [{ data: donors }, { data: outreach }] = await Promise.all([
    donorIds.length ? supabase.from("donors").select("id,full_name,area").in("id", donorIds) : { data: [] },
    requestIds.length ? supabase.from("outreach").select("id,donor_id,request_id,response_token,status").in("request_id", requestIds).in("donor_id", donorIds) : { data: [] },
  ]);
  const donorMap = new Map((donors ?? []).map((donor) => [donor.id, donor]));
  const outreachMap = new Map((outreach ?? []).map((row) => [`${row.request_id}:${row.donor_id}`, row]));
  const inboxMessages = (messages ?? []).map((message) => {
    const donor = donorMap.get(message.donor_id);
    const related = outreachMap.get(`${message.request_id}:${message.donor_id}`);
    return {
      ...message,
      donor_name: donor?.full_name ?? "Donor",
      area: donor?.area ?? "Peshawar",
      response_token: related?.response_token ?? null,
      outreach_status: related?.status ?? null,
    };
  });
  return (
    <>
      <PageTitle eyebrow="Stage demo" title="Donor simulator" description="Phone-style inboxes with working accept and decline actions using the public response-token flow." />
      {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-sm text-red-800">{error.message}</p>}
      <SimulatorInbox initialMessages={inboxMessages} />
    </>
  );
}
