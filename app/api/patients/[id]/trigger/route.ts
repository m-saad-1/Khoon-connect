import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getServerSupabase } from "@/lib/supabase/server";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "Invalid patient ID." }, { status: 400 });
  const supabase = await getServerSupabase();
  if (!supabase) return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  const { data: userResult } = await supabase.auth.getUser();
  if (!userResult.user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { data: patient, error: patientError } = await supabase
    .from("patients")
    .select("id,blood_group,hospital_id,units_per_transfusion,next_transfusion_at")
    .eq("id", id)
    .maybeSingle();
  if (patientError || !patient) return NextResponse.json({ error: patientError?.message ?? "Patient not found." }, { status: 404 });
  const { data: request, error } = await supabase
    .from("blood_requests")
    .insert({
      patient_id: patient.id,
      hospital_id: patient.hospital_id,
      blood_group: patient.blood_group,
      units_needed: patient.units_per_transfusion,
      urgency: "urgent",
      needed_by: patient.next_transfusion_at,
      status: "new",
      parsed_by: "form",
      created_by: userResult.user.id,
    })
    .select("id")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 403 });
  const { error: tickError } = await supabase.rpc("agent_tick");
  if (tickError) return NextResponse.json({ id: request.id, warning: tickError.message }, { status: 201 });
  return NextResponse.json({ id: request.id }, { status: 201 });
}
