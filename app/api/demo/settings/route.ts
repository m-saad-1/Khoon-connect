import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getServerSupabase } from "@/lib/supabase/server";

const settingsSchema = z.object({
  demo_mode: z.boolean(),
  auto_simulate_replies: z.boolean(),
  accept_probability: z.number().min(0).max(1),
});

export async function GET() {
  const supabase = await getServerSupabase();
  if (!supabase) return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  const { data: userResult } = await supabase.auth.getUser();
  if (!userResult.user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { data, error } = await supabase.from("settings").select("demo_mode,auto_simulate_replies,accept_probability").limit(1).maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 403 });
  return NextResponse.json(data);
}

export async function PUT(request: NextRequest) {
  const parsed = settingsSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid demo settings." }, { status: 400 });
  const supabase = await getServerSupabase();
  if (!supabase) return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  const { data: userResult } = await supabase.auth.getUser();
  if (!userResult.user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { data: current, error: readError } = await supabase.from("settings").select("id").limit(1).maybeSingle();
  if (readError || !current) return NextResponse.json({ error: readError?.message ?? "Settings row is missing." }, { status: 404 });
  const { error } = await supabase.from("settings").update(parsed.data).eq("id", current.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 403 });
  return NextResponse.json({ ok: true });
}
