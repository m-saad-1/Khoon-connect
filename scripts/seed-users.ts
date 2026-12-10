import { createClient } from "@supabase/supabase-js";
import type { Database } from "../lib/database.types";

try {
  process.loadEnvFile(".env.local");
} catch (error) {
  if (!(error instanceof Error) || !("code" in error) || error.code !== "ENOENT") {
    throw error;
  }
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key =
  process.env.SUPABASE_SECRET_KEY ??
  process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  throw new Error(
    "Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY) in .env.local.",
  );
}

const email = "demo@khoonconnect.app";
const password = "KhoonDemo#2026";
const supabase = createClient<Database>(url, key, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const { data: users, error: listError } = await supabase.auth.admin.listUsers({
  page: 1,
  perPage: 1000,
});
if (listError) throw new Error(`Could not check the demo user: ${listError.message}`);

const existing = users.users.find(
  (user) => user.email?.toLowerCase() === email,
);
const userResult = existing
  ? await supabase.auth.admin.updateUserById(existing.id, {
      password,
      email_confirm: true,
      user_metadata: { full_name: "Khoon Demo Coordinator" },
      app_metadata: { role: "coordinator" },
    })
  : await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: "Khoon Demo Coordinator" },
      app_metadata: { role: "coordinator" },
    });
if (userResult.error || !userResult.data.user) {
  throw new Error(`Could not create the demo user: ${userResult.error?.message ?? "No user returned."}`);
}

const { error: profileError } = await supabase.from("profiles").upsert(
  {
    id: userResult.data.user.id,
    full_name: "Khoon Demo Coordinator",
    role: "coordinator",
  },
  { onConflict: "id" },
);
if (profileError) throw new Error(`Could not configure the demo profile: ${profileError.message}`);

console.info(`Demo coordinator ready: ${email}`);
console.info(`Demo password: ${password}`);
