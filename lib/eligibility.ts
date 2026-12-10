import { BLOOD_COMPATIBILITY, type BloodGroup } from "@/lib/domain";

export interface DonorEligibilityInput {
  dateOfBirth: string;
  weightKg: number;
  lastDonationAt: string | null;
  isAvailable: boolean;
  paused?: boolean;
  lastContactedAt?: string | null;
}

export interface EligibilitySettings {
  minAgeYears: number;
  maxAgeYears: number;
  minWeightKg: number;
  minDonationIntervalDays: number;
  antiSpamDays: number;
}

export const DEFAULT_ELIGIBILITY_SETTINGS: EligibilitySettings = {
  minAgeYears: 18,
  maxAgeYears: 60,
  minWeightKg: 50,
  minDonationIntervalDays: 90,
  antiSpamDays: 7,
};

export interface EligibilityResult {
  eligible: boolean;
  reasons: string[];
  daysUntilEligible: number;
}

const DAY_MS = 86_400_000;

export function getDonorEligibility(
  donor: DonorEligibilityInput,
  now: Date = new Date(),
  urgency: "critical" | "urgent" | "scheduled" = "urgent",
  settings: EligibilitySettings = DEFAULT_ELIGIBILITY_SETTINGS,
): EligibilityResult {
  const reasons: string[] = [];
  const birth = new Date(`${donor.dateOfBirth}T00:00:00Z`);
  const today = new Date(now.toISOString().slice(0, 10) + "T00:00:00Z");
  let age = today.getUTCFullYear() - birth.getUTCFullYear();
  const beforeBirthday =
    today.getUTCMonth() < birth.getUTCMonth() ||
    (today.getUTCMonth() === birth.getUTCMonth() &&
      today.getUTCDate() < birth.getUTCDate());
  if (beforeBirthday) age -= 1;
  if (!Number.isFinite(birth.getTime()) || age < settings.minAgeYears) {
    reasons.push(`Must be at least ${settings.minAgeYears} years old`);
  } else if (age > settings.maxAgeYears) {
    reasons.push(`Must be ${settings.maxAgeYears} years old or younger`);
  }
  if (donor.weightKg < settings.minWeightKg) {
    reasons.push(`Weight must be at least ${settings.minWeightKg} kg`);
  }
  if (!donor.isAvailable || donor.paused) reasons.push("Donor is unavailable");

  let daysUntilEligible = 0;
  if (donor.lastDonationAt) {
    const elapsed = Math.floor(
      (today.getTime() -
        new Date(donor.lastDonationAt).getTime()) /
        DAY_MS,
    );
    daysUntilEligible = Math.max(
      0,
      settings.minDonationIntervalDays - elapsed,
    );
    if (daysUntilEligible > 0) {
      reasons.push(`Can donate again in ${daysUntilEligible} days`);
    }
  }
  if (
    urgency !== "critical" &&
    donor.lastContactedAt &&
    today.getTime() - new Date(donor.lastContactedAt).getTime() <
      settings.antiSpamDays * DAY_MS
  ) {
    reasons.push(`Recently contacted within ${settings.antiSpamDays} days`);
  }
  return { eligible: reasons.length === 0, reasons, daysUntilEligible };
}

export function ageOnDate(dateOfBirth: string, onDate: Date): number {
  const birth = new Date(`${dateOfBirth}T00:00:00Z`);
  let age = onDate.getUTCFullYear() - birth.getUTCFullYear();
  if (
    onDate.getUTCMonth() < birth.getUTCMonth() ||
    (onDate.getUTCMonth() === birth.getUTCMonth() &&
      onDate.getUTCDate() < birth.getUTCDate())
  ) {
    age -= 1;
  }
  return age;
}

export function isCompatible(
  recipient: BloodGroup,
  donor: BloodGroup,
): boolean {
  return BLOOD_COMPATIBILITY[recipient].includes(donor);
}
