import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

const TOKEN_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function page(title: string, message: string, status = 200) {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
</head>
<body style="margin:0;padding:32px 16px;background:#FAF8F5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#1C1917;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
    <tr>
      <td align="center">
        <table role="presentation" width="580" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:580px;background:#FFFFFF;border:1px solid #E8E4DC;border-radius:16px;">
          <tr>
            <td style="padding:32px 28px;">
              <p style="margin:0 0 12px;font-family:Georgia,'Times New Roman',serif;font-size:28px;color:#1C4E41;">Bloomly</p>
              <h1 style="margin:0 0 12px;font-family:Georgia,'Times New Roman',serif;font-size:24px;font-weight:normal;">${title}</h1>
              <p style="margin:0;font-size:16px;line-height:1.6;">${message}</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
  return new Response(html, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}

async function clearStoryEmailFlag(
  supabase: ReturnType<typeof createClient>,
  email: string,
) {
  const wanted = email.trim().toLowerCase();
  if (!wanted) return "";
  const ids: string[] = [];
  const pageSize = 1000;
  let from = 0;
  while (true) {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, email")
      .range(from, from + pageSize - 1);
    if (error) return error.message;
    if (!data || data.length === 0) break;
    for (const row of data) {
      if (String(row.email || "").trim().toLowerCase() === wanted) ids.push(row.id);
    }
    if (data.length < pageSize) break;
    from += pageSize;
  }
  if (!ids.length) return "";
  const { error } = await supabase
    .from("profiles")
    .update({ email_notifications: false })
    .in("id", ids);
  return error ? error.message : "";
}

Deno.serve(async (req) => {
  if (req.method !== "GET" && req.method !== "POST") {
    return page("Unsubscribe", "This link cannot be used that way.", 405);
  }
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return page("Unsubscribe", "Unsubscribe is not available right now.", 500);
  }

  const url = new URL(req.url);
  const token = (url.searchParams.get("token") || "").trim();
  if (!TOKEN_PATTERN.test(token)) {
    return page("Unsubscribe", "This unsubscribe link is not valid.", 400);
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
  const { data, error } = await supabase
    .from("subscribers")
    .update({ unsubscribed_at: new Date().toISOString() })
    .eq("unsubscribe_token", token)
    .select("id, email")
    .maybeSingle();

  if (error) {
    console.error("Unsubscribe failed", error.message);
    return page("Unsubscribe", "We could not update your subscription. Please try the link again.", 500);
  }
  if (!data) {
    return page("Unsubscribe", "This unsubscribe link is not valid.", 404);
  }

  const flagError = await clearStoryEmailFlag(supabase, data.email || "");
  if (flagError) {
    console.error("Unsubscribe flag failed", flagError);
    return page("Unsubscribe", "We could not update your subscription. Please try the link again.", 500);
  }

  return page(
    "You're unsubscribed",
    "You will not receive new story emails from Bloomly. You can still read stories at bloomly.co.ke whenever you want.",
  );
});
