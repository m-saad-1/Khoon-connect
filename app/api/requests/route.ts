import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { BLOOD_GROUPS } from "@/lib/domain";
import { getServerSupabase } from "@/lib/supabase/server";

const requestSchema = z.object({
  hospital_id: z.string().uuid().optional().nullable(),
  hospital_name: z.string().min(2).max(150),
  blood_group: z.enum(BLOOD_GROUPS),
  units_needed: z.number().int().min(1).max(20),
  needed_by: z.string().datetime({ offset: true }),
  urgency: z.enum(["critical", "urgent", "scheduled"]),
  raw_text: z.string().max(5000).optional().nullable(),
  parsed_by: z.enum(["llm", "rules", "form"]),
  patient_name: z.string().max(100).optional(),
});

export async function POST(request: NextRequest) {
  const parsed = requestSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid request details." }, { status: 400 });
  }
  const supabase = await getServerSupabase();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase is not configured. Add the public URL and publishable key to .env.local." }, { status: 503 });
  }
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) {
    return NextResponse.json({ error: "Sign in as a coordinator to create a request." }, { status: 401 });
  }
  const { data: hospital, error: hospitalError } = await supabase
    .from("hospitals")
    .select("id")
    .eq(parsed.data.hospital_id ? "id" : "name", parsed.data.hospital_id ?? parsed.data.hospital_name)
    .maybeSingle();
  if (hospitalError || !hospital) {
    return NextResponse.json({ error: hospitalError?.message ?? "Select a hospital from the configured list." }, { status: 400 });
  }
  let patientId: string | null = null;
  if (parsed.data.patient_name?.trim()) {
    const { data: patient, error: patientError } = await supabase
      .from("patients")
      .select("id")
      .eq("full_name", parsed.data.patient_name.trim())
      .eq("hospital_id", hospital.id)
      .eq("blood_group", parsed.data.blood_group)
      .maybeSingle();
    if (patientError) return NextResponse.json({ error: patientError.message }, { status: 400 });
    patientId = patient?.id ?? null;
  }
  const { data, error } = await supabase
    .from("blood_requests")
    .insert({
      patient_id: patientId,
      hospital_id: hospital.id,
      blood_group: parsed.data.blood_group,
      units_needed: parsed.data.units_needed,
      needed_by: parsed.data.needed_by,
      urgency: parsed.data.urgency,
      raw_text: parsed.data.raw_text ?? null,
      parsed_by: parsed.data.parsed_by,
      created_by: userData.user.id,
      status: "new",
    })
    .select("id")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 403 });
  const tick = await supabase.rpc("agent_tick");
  if (tick.error) {
    return NextResponse.json({
      id: data.id,
      warning: `Request was saved, but the agent did not start: ${tick.error.message}`,
    }, { status: 201 });
  }
  return NextResponse.json({ id: data.id }, { status: 201 });
}
