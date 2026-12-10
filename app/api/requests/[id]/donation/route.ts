import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getServerSupabase } from "@/lib/supabase/server";

const outcomeSchema = z.object({
  outreach_id: z.string().uuid(),
  outcome: z.enum(["donated", "no_show"]),
});

export async function POST(request: NextRequest) {
  const parsed = outcomeSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Choose donated or no-show." }, { status: 400 });
  const supabase = await getServerSupabase();
  if (!supabase) return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  const { data: userResult } = await supabase.auth.getUser();
  if (!userResult.user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  const { data, error } = await supabase.rpc("mark_donation", {
    p_outreach_id: parsed.data.outreach_id,
    p_outcome: parsed.data.outcome,
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 403 });
  return NextResponse.json(data);
}
