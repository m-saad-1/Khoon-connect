import Link from "next/link";
import { PageTitle } from "@/components/page-title";
import { DonorProfile } from "@/components/donor-profile";
import { getDonorEligibility, DEFAULT_ELIGIBILITY_SETTINGS } from "@/lib/eligibility";
import { getServerSupabase } from "@/lib/supabase/server";

export default async function MyDonorPage() {
  const supabase = await getServerSupabase();
  if (!supabase) return <><PageTitle title="My donor profile" /><p className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">Sign-in and donor profile require Supabase configuration.</p></>;
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return <><PageTitle title="My donor profile" /><p className="rounded-xl border border-[var(--border)] p-5 text-sm">Please <Link href="/login" className="font-semibold text-red-700 hover:underline">sign in</Link> to view your donor profile.</p></>;
  const [{ data: donor, error }, { data: settings }] = await Promise.all([
    supabase.from("donors").select("id,full_name,blood_group,area,is_available,total_donations,last_donation_at,date_of_birth,weight_kg,paused").eq("user_id", user.id).maybeSingle(),
    supabase.from("settings").select("min_age_years,max_age_years,min_weight_kg,min_donation_interval_days,anti_spam_days").limit(1).maybeSingle(),
  ]);
  if (error) return <><PageTitle title="My donor profile" /><p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{error.message}</p></>;
  if (!donor) return <><PageTitle title="My donor profile" /><p className="rounded-xl border border-[var(--border)] p-5 text-sm">No donor profile is linked to this account. <Link href="/signup" className="font-semibold text-red-700 hover:underline">Register as a donor</Link>.</p></>;
  const { data: donations } = await supabase.from("outreach").select("id,created_at,status").eq("donor_id", donor.id).in("status", ["donated", "no_show"]).order("created_at", { ascending: false });
  const eligibility = getDonorEligibility({
    dateOfBirth: donor.date_of_birth,
    weightKg: donor.weight_kg,
    lastDonationAt: donor.last_donation_at,
    isAvailable: donor.is_available,
    paused: donor.paused,
  }, new Date(), "urgent", settings ? {
    minAgeYears: settings.min_age_years,
    maxAgeYears: settings.max_age_years,
    minWeightKg: settings.min_weight_kg,
    minDonationIntervalDays: settings.min_donation_interval_days,
    antiSpamDays: settings.anti_spam_days,
  } : DEFAULT_ELIGIBILITY_SETTINGS);
  return <><PageTitle eyebrow="Donor dashboard" title={`Assalam o Alaikum, ${donor.full_name.split(" ")[0]}`} description="Your availability, eligibility, and impact." /><DonorProfile donor={donor} eligibility={eligibility} donations={donations ?? []} /></>;
}
