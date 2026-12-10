import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { BLOOD_GROUPS } from "@/lib/domain";
import { PESHAWAR_AREA_COORDINATES, PESHAWAR_AREA_NAMES } from "@/lib/areas";
import { getAdminSupabase } from "@/lib/supabase/admin";

const signupSchema = z.discriminatedUnion("role", [
  z.object({
    role: z.literal("donor"),
    full_name: z.string().trim().min(2).max(100),
    email: z.string().email(),
    password: z.string().min(10).max(128),
    phone: z.string().regex(/^\+92\d{10}$/),
    blood_group: z.enum(BLOOD_GROUPS),
    date_of_birth: z.string().date(),
    weight_kg: z.number().min(35).max(200),
    area: z.enum(PESHAWAR_AREA_NAMES),
  }),
  z.object({
    role: z.literal("coordinator"),
    full_name: z.string().trim().min(2).max(100),
    email: z.string().email(),
    password: z.string().min(10).max(128),
    invite_code: z.string().min(1),
  }),
]);

export async function POST(request: NextRequest) {
  const parsed = signupSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid signup details." }, { status: 400 });
  }
  if (
    parsed.data.role === "coordinator" &&
    (!process.env.COORDINATOR_INVITE_CODE ||
      parsed.data.invite_code !== process.env.COORDINATOR_INVITE_CODE)
  ) {
    return NextResponse.json({ error: "The coordinator invite code is not valid." }, { status: 403 });
  }

  let supabase: ReturnType<typeof getAdminSupabase>;
  try {
    supabase = getAdminSupabase();
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Server Supabase configuration is missing." },
      { status: 503 },
    );
  }

  const { data: created, error: createError } =
    await supabase.auth.admin.createUser({
      email: parsed.data.email,
      password: parsed.data.password,
      email_confirm: true,
      user_metadata: {
        full_name: parsed.data.full_name,
      },
      app_metadata: { role: parsed.data.role },
    });
  if (createError || !created.user) {
    return NextResponse.json({ error: createError?.message ?? "Account creation failed." }, { status: 400 });
  }

  if (parsed.data.role === "donor") {
    const area = PESHAWAR_AREA_COORDINATES[parsed.data.area];
    const { error: donorError } = await supabase.from("donors").insert({
      full_name: parsed.data.full_name,
      phone: parsed.data.phone,
      blood_group: parsed.data.blood_group,
      date_of_birth: parsed.data.date_of_birth,
      weight_kg: parsed.data.weight_kg,
      area: parsed.data.area,
      location: `SRID=4326;POINT(${area.longitude} ${area.latitude})`,
      is_available: true,
      reliability: 0.5,
      total_donations: 0,
      preferred_language: "en",
      user_id: created.user.id,
    });
    if (donorError) {
      await supabase.auth.admin.deleteUser(created.user.id);
      return NextResponse.json({ error: donorError.message }, { status: 500 });
    }
  }
  return NextResponse.json({ ok: true }, { status: 201 });
}
