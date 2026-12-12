import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { buildWelcomeEmail, greetingName } from "../_shared/email.js";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") || "";
const RESEND_FROM_EMAIL = Deno.env.get("RESEND_FROM_EMAIL") || "";
const NEW_ACCOUNT_WINDOW_MS = 48 * 60 * 60 * 1000;

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function missingResendSecrets() {
  const missing: string[] = [];
  if (!RESEND_API_KEY) missing.push("RESEND_API_KEY");
  if (!RESEND_FROM_EMAIL) missing.push("RESEND_FROM_EMAIL");
  return missing;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return jsonResponse({ error: "Supabase service role key is missing." }, 500);
  }

  let email = "";
  let requestedName = "";
  try {
    const body = await req.json();
    email = String(body?.email || "").trim().toLowerCase();
    requestedName = String(body?.name || "").trim();
  } catch {
    return jsonResponse({ error: "Invalid JSON payload." }, 400);
  }
  if (!email || !isValidEmail(email)) {
    return jsonResponse({ error: "Valid email is required." }, 400);
  }

  const missing = missingResendSecrets();
  if (missing.length) {
    console.warn("Resend not configured; skipping account welcome.");
    return jsonResponse({ email_status: "skipped", missing });
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  async function findProfile() {
    return supabase
      .from("profiles")
      .select("id, email, display_name, created_at, welcome_email_sent_at")
      .eq("email", email)
      .order("created_at", { ascending: false })
      .limit(1);
  }

  let { data: rows, error: lookupError } = await findProfile();
  if (!lookupError && !rows?.length) {
    await new Promise((resolve) => setTimeout(resolve, 400));
    const retry = await findProfile();
    rows = retry.data;
    lookupError = retry.error;
  }

  if (lookupError) {
    console.error("Account welcome lookup failed", lookupError.message);
    return jsonResponse({ error: "Unable to look up the new account." }, 500);
  }

  const profile = rows?.[0];
  if (!profile) {
    return jsonResponse({ email_status: "skipped", reason: "no_account" });
  }
  if (profile.welcome_email_sent_at) {
    return jsonResponse({ email_status: "already_sent" });
  }

  const createdAt = new Date(profile.created_at).getTime();
  if (!Number.isFinite(createdAt) || Date.now() - createdAt > NEW_ACCOUNT_WINDOW_MS) {
    return jsonResponse({ email_status: "skipped", reason: "not_new" });
  }

  const { data: claimed, error: claimError } = await supabase
    .from("profiles")
    .update({ welcome_email_sent_at: new Date().toISOString() })
    .eq("id", profile.id)
    .is("welcome_email_sent_at", null)
    .select("id")
    .maybeSingle();

  if (claimError) {
    console.error("Account welcome claim failed", claimError.message);
    return jsonResponse({ error: "Unable to record the welcome email." }, 500);
  }
  if (!claimed) {
    return jsonResponse({ email_status: "already_sent" });
  }

  const name = greetingName(requestedName, email) === "Friend"
    ? greetingName(profile.display_name, email) === "Friend"
      ? ""
      : profile.display_name
    : requestedName;

  const welcome = buildWelcomeEmail({ name, email });

  try {
    const resendResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: RESEND_FROM_EMAIL,
        to: [email],
        subject: welcome.subject,
        html: welcome.html,
        text: welcome.text,
      }),
    });

    if (!resendResponse.ok) {
      console.error("Resend error", resendResponse.status);
      await supabase
        .from("profiles")
        .update({ welcome_email_sent_at: null })
        .eq("id", profile.id);
      return jsonResponse({ email_status: "failed" }, 502);
    }
  } catch (error) {
    console.error("Resend request failed", error instanceof Error ? error.message : "request failed");
    await supabase
      .from("profiles")
      .update({ welcome_email_sent_at: null })
      .eq("id", profile.id);
    return jsonResponse({ email_status: "failed" }, 502);
  }

  return jsonResponse({ email_status: "sent" });
});
