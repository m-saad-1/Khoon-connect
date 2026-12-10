import { notFound } from "next/navigation";
import { z } from "zod";
import { PublicResponse } from "@/components/public-response";
import { getServerSupabase } from "@/lib/supabase/server";

const publicOutreachSchema = z.object({
  first_name: z.string(),
  hospital_name: z.string(),
  blood_group: z.string(),
  needed_by: z.string(),
  request_status: z.string(),
  outreach_status: z.string(),
  expired: z.boolean(),
});

export default async function PublicResponsePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (!/^[a-f0-9]{48}$/i.test(token)) notFound();
  const supabase = await getServerSupabase();
  if (!supabase) return <main className="grid min-h-screen place-items-center p-4"><p className="max-w-md rounded-xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900">This response service is temporarily unavailable.</p></main>;
  const { data, error } = await supabase.rpc("get_outreach_by_token", { p_token: token });
  if (error) notFound();
  const parsed = publicOutreachSchema.safeParse(data);
  if (!parsed.success) notFound();
  return <main className="grid min-h-screen place-items-center bg-[var(--muted)] px-4 py-10"><div className="w-full max-w-md"><PublicResponse token={token} outreach={parsed.data} /><p className="mt-5 text-center text-xs text-[var(--muted-foreground)]">LLM for language, deterministic rules for medical safety.</p></div></main>;
}
