import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { parseIntakeRules, intakeSchema } from "@/lib/intake";
import { getServerSupabase } from "@/lib/supabase/server";

const inputSchema = z.object({ text: z.string().trim().min(8).max(5000) });

export async function POST(request: NextRequest) {
  const body = inputSchema.safeParse(await request.json());
  if (!body.success) {
    return NextResponse.json({ error: "Enter a request message of at least 8 characters." }, { status: 400 });
  }
  let rulesResult;
  try {
    rulesResult = parseIntakeRules(body.data.text);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not parse the request." },
      { status: 422 },
    );
  }

  const supabase = await getServerSupabase();
  if (supabase) {
    const { data, error } = await supabase.functions.invoke("agent-intake", {
      body: { text: body.data.text },
    });
    if (!error) {
      const validated = intakeSchema.safeParse(data);
      if (validated.success) return NextResponse.json(validated.data);
    }
  }
  return NextResponse.json(rulesResult);
}
