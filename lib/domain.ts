export const BLOOD_GROUPS = [
  "O-",
  "O+",
  "A-",
  "A+",
  "B-",
  "B+",
  "AB-",
  "AB+",
] as const;

export type BloodGroup = (typeof BLOOD_GROUPS)[number];
export type Urgency = "critical" | "urgent" | "scheduled";
export type RequestStatus =
  | "new"
  | "matching"
  | "outreach"
  | "confirmed"
  | "fulfilled"
  | "needs_human"
  | "expired"
  | "cancelled";
export type OutreachStatus =
  | "queued"
  | "sent"
  | "accepted"
  | "declined"
  | "no_response"
  | "cancelled"
  | "donated"
  | "no_show";

export const BLOOD_COMPATIBILITY: Record<BloodGroup, readonly BloodGroup[]> = {
  "O-": ["O-"],
  "O+": ["O+", "O-"],
  "A-": ["A-", "O-"],
  "A+": ["A+", "A-", "O+", "O-"],
  "B-": ["B-", "O-"],
  "B+": ["B+", "B-", "O+", "O-"],
  "AB-": ["AB-", "A-", "B-", "O-"],
  "AB+": BLOOD_GROUPS,
};

export function isBloodGroup(value: string): value is BloodGroup {
  return (BLOOD_GROUPS as readonly string[]).includes(value);
}

export function compatibleDonorGroups(recipient: BloodGroup): BloodGroup[] {
  return [...BLOOD_COMPATIBILITY[recipient]];
}
