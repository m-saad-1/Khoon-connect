import { DonorDirectory } from "@/components/donor-directory";
import { EmptyState } from "@/components/empty-state";
import { PageTitle } from "@/components/page-title";
import { Card, CardContent } from "@/components/ui/card";
import { DEFAULT_ELIGIBILITY_SETTINGS, getDonorEligibility } from "@/lib/eligibility";
import { getServerSupabase } from "@/lib/supabase/server";

export default async function DonorsPage() {
  const supabase = await getServerSupabase();
  if (!supabase) return <><PageTitle title="Donors" description="Connect Supabase to search and filter the donor network." /><Card><CardContent className="p-6 text-sm text-[var(--muted-foreground)]">Donor directory is not available until Supabase is configured.</CardContent></Card></>;
  const [{ data, error }, { data: settings }] = await Promise.all([
    supabase.from("donors").select("id,full_name,phone,blood_group,area,date_of_birth,weight_kg,last_donation_at,is_available,paused").order("full_name"),
    supabase.from("settings").select("min_age_years,max_age_years,min_weight_kg,min_donation_interval_days,anti_spam_days").limit(1).maybeSingle(),
  ]);
  const eligibilitySettings = settings ? {
    minAgeYears: settings.min_age_years,
    maxAgeYears: settings.max_age_years,
    minWeightKg: settings.min_weight_kg,
    minDonationIntervalDays: settings.min_donation_interval_days,
    antiSpamDays: settings.anti_spam_days,
  } : DEFAULT_ELIGIBILITY_SETTINGS;
  const today = new Date();
  const rows = (data ?? []).map((donor) => {
    const result = getDonorEligibility({
      dateOfBirth: donor.date_of_birth,
      weightKg: donor.weight_kg,
      lastDonationAt: donor.last_donation_at,
      isAvailable: donor.is_available,
      paused: donor.paused,
    }, today, "urgent", eligibilitySettings);
    return { ...donor, eligible_now: result.eligible, eligibility_reason: result.reasons[0] ?? "Eligible" };
  });
  return (
    <>
      <PageTitle eyebrow="Network" title="Donor directory" description="Search donors and review their current deterministic eligibility." />
      {error ? <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">{error.message}</p> : rows.length ? <DonorDirectory donors={rows} /> : <EmptyState title="No donors found" description="Donor registrations will show here once the database has been seeded." />}
    </>
  );
}
