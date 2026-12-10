import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const secretKeys = Deno.env.get("SUPABASE_SECRET_KEYS");
  const parsedKeys: unknown = secretKeys ? JSON.parse(secretKeys) : null;
  const defaultSecret =
    parsedKeys !== null &&
    typeof parsedKeys === "object" &&
    "default" in parsedKeys &&
    typeof parsedKeys.default === "string"
      ? parsedKeys.default
      : undefined;
  const expectedSecret =
    defaultSecret ??
    Deno.env.get("SUPABASE_SECRET_KEY") ??
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!expectedSecret || request.headers.get("apikey") !== expectedSecret) {
    return Response.json({ error: "A valid Supabase secret key is required." }, { status: 401, headers: corsHeaders });
  }
  const accountSid = Deno.env.get("TWILIO_ACCOUNT_SID");
  const authToken = Deno.env.get("TWILIO_AUTH_TOKEN");
  const from = Deno.env.get("TWILIO_FROM_NUMBER");
  const url = Deno.env.get("SUPABASE_URL");
  const key =
    defaultSecret ??
    Deno.env.get("SUPABASE_SECRET_KEY") ??
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!accountSid || !authToken || !from) {
    return Response.json({ error: "TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM_NUMBER are required." }, { status: 503, headers: corsHeaders });
  }
  if (!url || !key) return Response.json({ error: "Supabase server credentials are missing." }, { status: 503, headers: corsHeaders });

  const supabase = createClient(url, key, { auth: { persistSession: false } });
  const { data: messages, error: queryError } = await supabase
    .from("messages")
    .select("id,donor_id,body")
    .eq("channel", "whatsapp")
    .eq("status", "queued")
    .limit(50);
  if (queryError) return Response.json({ error: queryError.message }, { status: 500, headers: corsHeaders });
  let sent = 0;
  const failures: string[] = [];
  for (const message of messages ?? []) {
    const { data: donor, error: donorError } = await supabase
      .from("donors")
      .select("phone")
      .eq("id", message.donor_id)
      .single();
    if (donorError || !donor) {
      failures.push(`${message.id}: ${donorError?.message ?? "Donor phone unavailable."}`);
      await supabase.from("messages").update({ status: "failed" }).eq("id", message.id);
      continue;
    }
    const form = new URLSearchParams({
      From: from.startsWith("whatsapp:") ? from : `whatsapp:${from}`,
      To: donor.phone.startsWith("whatsapp:") ? donor.phone : `whatsapp:${donor.phone}`,
      Body: message.body,
    });
    const twilioResponse = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, {
      method: "POST",
      headers: {
        authorization: `Basic ${btoa(`${accountSid}:${authToken}`)}`,
        "content-type": "application/x-www-form-urlencoded",
      },
      body: form.toString(),
    });
    if (!twilioResponse.ok) {
      const body = await twilioResponse.text();
      failures.push(`${message.id}: Twilio returned ${twilioResponse.status}: ${body}`);
      await supabase.from("messages").update({ status: "failed" }).eq("id", message.id);
      continue;
    }
    const { error: updateError } = await supabase.from("messages").update({ status: "sent", sent_at: new Date().toISOString() }).eq("id", message.id);
    if (updateError) failures.push(`${message.id}: Message sent but status update failed: ${updateError.message}`);
    else sent += 1;
  }
  return Response.json({ sent, failed: failures.length, failures }, { headers: corsHeaders });
});
