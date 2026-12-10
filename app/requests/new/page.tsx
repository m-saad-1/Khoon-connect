import { PageTitle } from "@/components/page-title";
import { RequestComposer } from "@/components/request-composer";
import { getServerSupabase } from "@/lib/supabase/server";

export default async function NewRequestPage() {
  const supabase = await getServerSupabase();
  const { data: hospitals } = supabase
    ? await supabase.from("hospitals").select("id,name").order("name")
    : { data: [] };
  return (
    <>
      <PageTitle
        eyebrow="New coordination"
        title="Create a blood request"
        description="Turn a message into a verified request. Donors are never contacted until you confirm the parsed details."
      />
      {!supabase && (
        <div className="mb-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          Supabase is not configured. Add the public URL and publishable key to .env.local to save requests.
        </div>
      )}
      <RequestComposer hospitals={hospitals ?? []} />
    </>
  );
}
