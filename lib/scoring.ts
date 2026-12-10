import { isCompatible } from "@/lib/eligibility";
import type { BloodGroup } from "@/lib/domain";

export interface DonorScoreInput {
  donorGroup: BloodGroup;
  recipientGroup: BloodGroup;
  distanceKm: number;
  reliability: number;
  daysSinceDonation: number | null;
  daysSinceContact: number | null;
}

export interface DonorScore {
  score: number;
  reason: string;
}

export function scoreDonor(input: DonorScoreInput): DonorScore {
  const exact = input.donorGroup === input.recipientGroup;
  const compatible = isCompatible(input.recipientGroup, input.donorGroup);
  const distanceScore = Math.max(0, 1 - input.distanceKm / 40);
  const reliabilityScore = Math.max(0, Math.min(1, input.reliability));
  const donationRecencyScore =
    input.daysSinceDonation === null
      ? 0.5
      : Math.max(0, Math.min(1, input.daysSinceDonation / 365));
  const contactScore =
    input.daysSinceContact === null
      ? 1
      : Math.max(0, Math.min(1, input.daysSinceContact / 30));

  // Weights: blood match 30, distance 25, reliability 20, donation recency 15, contact recency 10.
  const score = Math.round(
    (exact ? 30 : compatible ? 20 : 0) +
      distanceScore * 25 +
      reliabilityScore * 20 +
      donationRecencyScore * 15 +
      contactScore * 10,
  );
  const match = exact ? "exact blood-group match" : "compatible blood group";
  return {
    score: Math.max(0, Math.min(100, score)),
    reason: `${match}; ${input.distanceKm.toFixed(1)} km away; ${Math.round(
      reliabilityScore * 100,
    )}% reliability`,
  };
}

export function haversineKm(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
): number {
  const radians = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = radians(b.latitude - a.latitude);
  const dLon = radians(b.longitude - a.longitude);
  const lat1 = radians(a.latitude);
  const lat2 = radians(b.latitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}
