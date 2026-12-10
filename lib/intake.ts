import { z } from "zod";
import { BLOOD_GROUPS, type BloodGroup, type Urgency } from "@/lib/domain";

export const intakeSchema = z.object({
  blood_group: z.enum(BLOOD_GROUPS),
  units_needed: z.number().int().min(1).max(20),
  hospital_name: z.string().min(2),
  hospital_id: z.string().uuid().nullable().optional(),
  needed_by: z.string().datetime({ offset: true }),
  urgency: z.enum(["critical", "urgent", "scheduled"]),
  patient_name: z.string().optional(),
  language: z.enum(["en", "ur"]),
  confidence: z.number().min(0).max(1),
  parsed_by: z.enum(["llm", "rules"]),
});

export type IntakeResult = z.infer<typeof intakeSchema>;

const HOSPITALS = [
  { canonical: "Lady Reading Hospital", aliases: ["lady reading", "lrh"] },
  {
    canonical: "Hayatabad Medical Complex",
    aliases: ["hayatabad medical complex", "hmc"],
  },
  {
    canonical: "Khyber Teaching Hospital",
    aliases: ["khyber teaching", "kth"],
  },
  {
    canonical: "Northwest General Hospital",
    aliases: ["northwest general", "northwest"],
  },
  {
    canonical: "Fatimid Foundation Peshawar",
    aliases: ["fatimid", "thalassemia center", "thalassemia centre"],
  },
];

const GROUP_PATTERNS: Array<{ group: BloodGroup; patterns: RegExp[] }> = [
  { group: "AB+", patterns: [/\bab\s*(?:positive|pos)\b/i, /\bab\s*\+/i] },
  { group: "AB-", patterns: [/\bab\s*(?:negative|neg|minus|manfi)\b/i, /\bab\s*-/i] },
  { group: "A+", patterns: [/\ba\s*(?:positive|pos)\b/i, /\ba\s*\+/i] },
  { group: "A-", patterns: [/\ba\s*(?:negative|neg|minus|manfi)\b/i, /\ba\s*-/i] },
  { group: "B+", patterns: [/\bb\s*(?:positive|pos)\b/i, /\bb\s*\+/i] },
  { group: "B-", patterns: [/\bb\s*(?:negative|neg|minus|manfi)\b/i, /\bb\s*-/i] },
  { group: "O+", patterns: [/\bo\s*(?:positive|pos)\b/i, /\bo\s*\+/i] },
  { group: "O-", patterns: [/\bo\s*(?:negative|neg|minus|manfi)\b/i, /\bo\s*-/i] },
];

function nextTime(hour: number, minute: number, dayOffset: number): Date {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((item) => item.type === type)?.value);
  const target = new Date(Date.UTC(part("year"), part("month") - 1, part("day") + dayOffset, hour, minute));
  return new Date(target.getTime() - 300 * 60_000);
}

function parseTime(text: string): { hour: number; minute: number } | null {
  const match =
    text.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i) ??
    text.match(/\b(\d{1,2})(?::(\d{2}))?\s*baje\b/i) ??
    text.match(/\b(?:at|by)\s*(\d{1,2})(?::(\d{2}))?\b/i);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2] ?? "0");
  const meridiem = match[3]?.toLowerCase();
  if (minute > 59 || hour > 23) return null;
  if (meridiem === "pm" && hour < 12) hour += 12;
  if (meridiem === "am" && hour === 12) hour = 0;
  if (hour < 1 && !meridiem) return null;
  return { hour, minute };
}

export function parseIntakeRules(text: string): IntakeResult {
  const normalized = text.trim();
  const groupEntry = GROUP_PATTERNS.find(({ patterns }) =>
    patterns.some((pattern) => pattern.test(normalized)),
  );
  if (!groupEntry) throw new Error("Please include a valid blood group.");

  const hospitalEntry = HOSPITALS.find(({ aliases }) =>
    aliases.some((alias) => normalized.toLowerCase().includes(alias)),
  );
  if (!hospitalEntry) throw new Error("Please include a recognized Peshawar hospital.");

  const countMatch = normalized.match(
    /\b(\d+)\s*(?:bottles?|units?|bags?|do\s*bottle)\b/i,
  );
  const units = countMatch ? Number(countMatch[1]) : /\bdo\s*bottle\b/i.test(normalized) ? 2 : 1;
  if (units < 1 || units > 20) throw new Error("Units must be between 1 and 20.");

  const hasTomorrow = /\b(kal|tomorrow)\b/i.test(normalized);
  const hasToday = /\b(aaj|today)\b/i.test(normalized);
  const relativeDay = hasToday ? 0 : hasTomorrow || !hasToday ? 1 : 0;
  let parsedClock = parseTime(normalized);
  if (!parsedClock && /\b(subah|morning)\b/i.test(normalized)) {
    parsedClock = { hour: 10, minute: 0 };
  } else if (!parsedClock && /\b(shaam|evening)\b/i.test(normalized)) {
    parsedClock = { hour: 17, minute: 0 };
  } else if (!parsedClock && /\b(raat|night)\b/i.test(normalized)) {
    parsedClock = { hour: 20, minute: 0 };
  }
  const neededBy = nextTime(parsedClock?.hour ?? 10, parsedClock?.minute ?? 0, relativeDay);
  const hoursUntil = (neededBy.getTime() - Date.now()) / 3_600_000;
  const urgency: Urgency =
    hoursUntil <= 6 ? "critical" : hoursUntil <= 24 ? "urgent" : "scheduled";
  const language = /[\u0600-\u06ff]/u.test(normalized) ? "ur" : "en";
  const nameMatch = normalized.match(
    /(?:patient|mareez|for|ke liye)\s+(?:name\s+)?([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/i,
  );

  return intakeSchema.parse({
    blood_group: groupEntry.group,
    units_needed: units,
    hospital_name: hospitalEntry.canonical,
    needed_by: neededBy.toISOString(),
    urgency,
    ...(nameMatch?.[1] ? { patient_name: nameMatch[1] } : {}),
    language,
    confidence: groupEntry && hospitalEntry ? 0.82 : 0.55,
    parsed_by: "rules",
  });
}

export function getKnownHospitals(): string[] {
  return HOSPITALS.map(({ canonical }) => canonical);
}
