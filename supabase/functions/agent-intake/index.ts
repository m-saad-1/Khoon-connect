import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "npm:zod@4";

const corsHeaders = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, x-client-info, apikey, content-type",
  "access-control-allow-methods": "POST, OPTIONS",
};

const bloodGroups = ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"] as const;
const urgencyValues = ["critical", "urgent", "scheduled"] as const;
const outputSchema = z.object({
  blood_group: z.enum(bloodGroups),
  units_needed: z.number().int().min(1).max(20),
  hospital_name: z.string().min(2),
  hospital_id: z.string().uuid().nullable(),
  needed_by: z.iso.datetime({ offset: true }),
  urgency: z.enum(urgencyValues),
  patient_name: z.string().optional(),
  language: z.enum(["en", "ur"]),
  confidence: z.number().min(0).max(1),
  parsed_by: z.enum(["llm", "rules"]),
});

type Hospital = { id: string; name: string };
const hospitalAliases = [
  { canonical: "Lady Reading Hospital", aliases: ["lady reading", "lrh"] },
  { canonical: "Hayatabad Medical Complex", aliases: ["hayatabad medical complex", "hmc"] },
  { canonical: "Khyber Teaching Hospital", aliases: ["khyber teaching", "kth"] },
  { canonical: "Northwest General Hospital", aliases: ["northwest general", "northwest"] },
  { canonical: "Fatimid Foundation Peshawar", aliases: ["fatimid", "thalassemia center", "thalassemia centre"] },
];

function findBloodGroup(text: string): (typeof bloodGroups)[number] | null {
  const patterns: Array<{ group: (typeof bloodGroups)[number]; tests: RegExp[] }> = [
    { group: "AB+", tests: [/\bab\s*(?:positive|pos)\b/i, /\bab\s*\+/i] },
    { group: "AB-", tests: [/\bab\s*(?:negative|neg|minus|manfi)\b/i, /\bab\s*-/i] },
    { group: "A+", tests: [/\ba\s*(?:positive|pos)\b/i, /\ba\s*\+/i] },
    { group: "A-", tests: [/\ba\s*(?:negative|neg|minus|manfi)\b/i, /\ba\s*-/i] },
    { group: "B+", tests: [/\bb\s*(?:positive|pos)\b/i, /\bb\s*\+/i] },
    { group: "B-", tests: [/\bb\s*(?:negative|neg|minus|manfi)\b/i, /\bb\s*-/i] },
    { group: "O+", tests: [/\bo\s*(?:positive|pos)\b/i, /\bo\s*\+/i] },
    { group: "O-", tests: [/\bo\s*(?:negative|neg|minus|manfi)\b/i, /\bo\s*-/i] },
  ];
  return patterns.find(({ tests }) => tests.some((pattern) => pattern.test(text)))?.group ?? null;
}

function dateAtKarachi(hour: number, minute: number, dayOffset: number): string {
  const now = new Date();
  const local = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Karachi" }));
  local.setDate(local.getDate() + dayOffset);
  local.setHours(hour, minute, 0, 0);
  return new Date(local.getTime() - 300 * 60_000).toISOString();
}

function parseWithRules(text: string, hospitals: Hospital[]) {
  const group = findBloodGroup(text);
  if (!group) throw new Error("Please include a valid blood group.");
  const normalized = text.toLowerCase();
  const alias = hospitalAliases.find((item) => item.aliases.some((name) => normalized.includes(name)));
  if (!alias) throw new Error("Please include a recognized Peshawar hospital.");
  const hospital = hospitals.find((item) => item.name.toLowerCase() === alias.canonical.toLowerCase());
  const count = text.match(/\b(\d+)\s*(?:bottles?|units?|bags?)\b/i);
  const units = count ? Number(count[1]) : /\bdo\s*bottle\b/i.test(text) ? 2 : 1;
  if (!Number.isInteger(units) || units < 1 || units > 20) throw new Error("Units must be between 1 and 20.");
  const time =
    text.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i) ??
    text.match(/\b(\d{1,2})(?::(\d{2}))?\s*baje\b/i) ??
    text.match(/\b(?:at|by)\s*(\d{1,2})(?::(\d{2}))?\b/i);
  let hour = time ? Number(time[1]) : /\b(shaam|evening)\b/i.test(text) ? 17 : /\b(raat|night)\b/i.test(text) ? 20 : 10;
  const minute = Number(time?.[2] ?? "0");
  if (time?.[3]?.toLowerCase() === "pm" && hour < 12) hour += 12;
  if (time?.[3]?.toLowerCase() === "am" && hour === 12) hour = 0;
  if (hour > 23 || minute > 59) throw new Error("The requested time is not valid.");
  const dayOffset = /\b(aaj|today)\b/i.test(text) ? 0 : 1;
  const neededBy = dateAtKarachi(hour, minute, dayOffset);
  const hoursUntil = (new Date(neededBy).getTime() - Date.now()) / 3_600_000;
  const urgency = hoursUntil <= 6 ? "critical" : hoursUntil <= 24 ? "urgent" : "scheduled";
  return outputSchema.parse({
    blood_group: group,
    units_needed: units,
    hospital_name: alias.canonical,
    hospital_id: hospital?.id ?? null,
    needed_by: neededBy,
    urgency,
    language: /[\u0600-\u06ff]/u.test(text) ? "ur" : "en",
    confidence: 0.82,
    parsed_by: "rules",
  });
}

function getSupabaseSecret(): string | null {
  const encoded = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (encoded) {
    const parsed: unknown = JSON.parse(encoded);
    if (
      parsed !== null &&
      typeof parsed === "object" &&
      "default" in parsed &&
      typeof parsed.default === "string"
    ) {
      return parsed.default;
    }
  }
  return (
    Deno.env.get("SUPABASE_SECRET_KEY") ??
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ??
    null
  );
}

async function parseWithModel(text: string, hospitals: Hospital[]) {
  const baseUrl = Deno.env.get("LLM_BASE_URL");
  const apiKey = Deno.env.get("LLM_API_KEY");
  const model = Deno.env.get("LLM_MODEL");
  if (!baseUrl || !apiKey || !model) return null;
  const known = hospitalAliases.map((hospital) => hospital.canonical).join(", ");
  const response = await fetch(`${baseUrl.replace(/\/+$/, "")}/chat/completions`, {
    method: "POST",
    headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
    signal: AbortSignal.timeout(12_000),
    body: JSON.stringify({
      model,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `Extract a blood request. Return only JSON with blood_group, units_needed, hospital_name, needed_by (ISO-8601 with +05:00 offset), urgency (critical if <=6h, urgent if <=24h, scheduled otherwise), patient_name (optional), language (en or ur), confidence (0..1). Blood group must be one of ${bloodGroups.join(", ")}. Choose hospital_name from: ${known}. Aliases: LRH=Lady Reading Hospital; HMC=Hayatabad Medical Complex; KTH=Khyber Teaching Hospital. Never infer medical compatibility.`,
        },
        { role: "user", content: text },
      ],
    }),
  });
  if (!response.ok) throw new Error(`LLM endpoint returned ${response.status}.`);
  const result = await response.json();
  const content = result?.choices?.[0]?.message?.content;
  if (typeof content !== "string") throw new Error("LLM response had no JSON content.");
  const candidate = JSON.parse(content) as Record<string, unknown>;
  const canonical = hospitalAliases.find((item) =>
    item.aliases.includes(String(candidate.hospital_name ?? "").toLowerCase()) ||
    item.canonical.toLowerCase() === String(candidate.hospital_name ?? "").toLowerCase(),
  );
  if (!canonical) throw new Error("LLM returned an unknown hospital.");
  const hospital = hospitals.find((item) => item.name.toLowerCase() === canonical.canonical.toLowerCase());
  return outputSchema.parse({
    ...candidate,
    hospital_name: canonical.canonical,
    hospital_id: hospital?.id ?? null,
    parsed_by: "llm",
  });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed." }, { status: 405, headers: corsHeaders });
  }
  try {
    const body = z.object({ text: z.string().trim().min(8).max(5000) }).safeParse(await request.json());
    if (!body.success) return Response.json({ error: "Provide a request message of 8 to 5000 characters." }, { status: 400, headers: corsHeaders });
    const url = Deno.env.get("SUPABASE_URL");
    const key = getSupabaseSecret();
    const hospitals: Hospital[] = [];
    if (url && key) {
      const supabase = createClient(url, key, { auth: { persistSession: false } });
      const { data, error } = await supabase.from("hospitals").select("id,name");
      if (error) throw new Error(`Hospital list unavailable: ${error.message}`);
      hospitals.push(...(data ?? []));
    }
    let result: ReturnType<typeof parseWithRules>;
    try {
      const modeled = await parseWithModel(body.data.text, hospitals);
      result = modeled ?? parseWithRules(body.data.text, hospitals);
    } catch (error) {
      console.warn("LLM intake failed; using deterministic parser.", error);
      result = parseWithRules(body.data.text, hospitals);
    }
    return Response.json(result, { headers: corsHeaders });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to parse request.";
    return Response.json({ error: message }, { status: 422, headers: corsHeaders });
  }
});
