import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getServerSupabase } from "@/lib/supabase/server";

type Params = { params: Promise<{ token: string }> };

export async function GET(_request: NextRequest, { params }: Params) {
  const { token } = await params;
  if (!/^[a-f0-9]{48}$/i.test(token)) {
    return NextResponse.json({ error: "This response link is not valid." }, { status: 404 });
  }
  const supabase = await getServerSupabase();
  if (!supabase) return NextResponse.json({ error: "Response service is unavailable." }, { status: 503 });
  const { data, error } = await supabase.rpc("get_outreach_by_token", { p_token: token });
  if (error) return NextResponse.json({ error: error.message }, { status: 404 });
  return NextResponse.json(data);
}

const answerSchema = z.object({ answer: z.enum(["accept", "decline"]) });

export async function POST(request: NextRequest, { params }: Params) {
  const { token } = await params;
  const parsed = answerSchema.safeParse(await request.json());
  if (!parsed.success || !/^[a-f0-9]{48}$/i.test(token)) {
    return NextResponse.json({ error: "Choose accept or decline using a valid response link." }, { status: 400 });
  }
  const supabase = await getServerSupabase();
  if (!supabase) return NextResponse.json({ error: "Response service is unavailable." }, { status: 503 });
  const { data, error } = await supabase.rpc("respond_to_outreach", {
    p_token: token,
    p_answer: parsed.data.answer,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json(data);
}
