import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { verifyGitHubAdmin } from "../_shared/github-admin.ts";
import { buildNewStoryEmail, unsubscribeLink } from "../_shared/email.js";
import { deliverStoryNotify, normalizeEmail } from "../_shared/story-notify.js";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-admin-key",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") || "";
const RESEND_FROM_EMAIL = Deno.env.get("RESEND_FROM_EMAIL") || "";
const ADMIN_PUBLISH_KEY = Deno.env.get("ADMIN_PUBLISH_KEY") || "";

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

const RESEND_BATCH_URL = "https://api.resend.com/emails/batch";
const STORY_COLUMNS =
  "id, title, author, author_anonymous, tags, slug, summary, excerpt, url, category, read_time_minutes, cover_image_url, cover_image_caption, cover_image_credit, published, status, notified_at";

type PostRecord = {
  id: number;
  title: string;
  author: string | null;
  author_anonymous?: boolean | null;
  tags?: string[] | null;
  slug: string;
  summary: string | null;
  excerpt?: string | null;
  url: string | null;
  category?: string | null;
  read_time_minutes?: number | null;
  cover_image_url?: string | null;
  cover_image_caption?: string | null;
  cover_image_credit?: string | null;
  published?: boolean | null;
  status?: string | null;
  notified_at?: string | null;
};

type SubscriberRow = {
  email: string;
  name?: string | null;
  unsubscribe_token: string | null;
  unsubscribed_at?: string | null;
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

function keysMatch(provided: string, expected: string) {
  if (!provided || !expected) return false;
  const left = new TextEncoder().encode(provided);
  const right = new TextEncoder().encode(expected);
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let index = 0; index < left.length; index += 1) {
    diff |= left[index] ^ right[index];
  }
  return diff === 0;
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .trim();
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function providerError(detail: string) {
  return detail.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]").slice(0, 300);
}

async function recordMail(
  postId: number,
  emails: string[],
  status: string,
  errorMessage = "",
) {
  if (!emails.length) return;
  const { error } = await supabase.from("email_logs").insert(
    emails.map((email) => ({
      post_id: postId,
      email,
      status,
      error_message: errorMessage.slice(0, 500),
    })),
  );
  if (error) console.error("email_logs insert failed");
}

async function postStoryBatch(messages: Record<string, unknown>[]) {
  const response = await fetch(RESEND_BATCH_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(messages),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    return { ok: false as const, status: response.status, safe: providerError(detail) };
  }
  const payloadJson = await response.json().catch(() => ({}));
  const data = Array.isArray(payloadJson?.data) ? payloadJson.data : [];
  return { ok: true as const, data };
}

async function deliverMessages(
  postId: number,
  messages: Record<string, unknown>[],
  emails: string[],
): Promise<{ sent: number; failed: number }> {
  const result = await postStoryBatch(messages);
  if (!result.ok) {
    if (result.status === 422 && messages.length > 1) {
      await sleep(250);
      const mid = Math.ceil(messages.length / 2);
      const left = await deliverMessages(postId, messages.slice(0, mid), emails.slice(0, mid));
      const right = await deliverMessages(postId, messages.slice(mid), emails.slice(mid));
      return { sent: left.sent + right.sent, failed: left.failed + right.failed };
    }
    console.error("Resend batch failed", result.status, result.safe);
    await recordMail(postId, emails, "failed", `${result.status} ${result.safe}`);
    return { sent: 0, failed: emails.length };
  }

  let sent = 0;
  let failed = 0;
  const logs: { post_id: number; email: string; status: string }[] = [];
  emails.forEach((email, index) => {
    const ok = Boolean(result.data[index] && result.data[index].id);
    if (ok) sent += 1;
    else failed += 1;
    logs.push({ post_id: postId, email, status: ok ? "sent" : "failed" });
  });
  if (logs.length) {
    const { error } = await supabase.from("email_logs").insert(logs);
    if (error) console.error("email_logs insert failed");
  }
  return { sent, failed };
}

async function authorize(req: Request) {
  if (keysMatch(req.headers.get("x-admin-key") || "", ADMIN_PUBLISH_KEY)) {
    return true;
  }
  const header = req.headers.get("Authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token || token === SUPABASE_SERVICE_ROLE_KEY) return false;

  const { data, error } = await supabase.auth.getUser(token);
  if (!error && data?.user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role, is_active")
      .eq("id", data.user.id)
      .maybeSingle();
    return profile?.role === "admin" && profile.is_active !== false;
  }

  const github = await verifyGitHubAdmin(req);
  return github.ok;
}

async function loadPages<T>(table: string, columns: string): Promise<T[]> {
  const rows: T[] = [];
  const pageSize = 1000;
  let from = 0;
  while (true) {
    const { data, error } = await supabase
      .from(table)
      .select(columns)
      .range(from, from + pageSize - 1);
    if (error) throw error;
    if (!data || data.length === 0) break;
    rows.push(...(data as T[]));
    if (data.length < pageSize) break;
    from += pageSize;
  }
  return rows;
}

async function loadPostById(id: number) {
  const { data, error } = await supabase
    .from("posts")
    .select(STORY_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return (data || null) as PostRecord | null;
}

async function fetchOrCreatePost(payload: Record<string, string>) {
  const title = (payload.title || "").trim();
  const summary = (payload.summary || "").trim();
  const author = (payload.author || "").trim();
  const url = (payload.url || "").trim();
  const slug = (payload.slug || slugify(title)).trim();

  if (!title || !author || !url) {
    throw new Error("Post title, author, and URL are required.");
  }

  const { data: existing, error: readError } = await supabase
    .from("posts")
    .select(STORY_COLUMNS)
    .eq("slug", slug)
    .maybeSingle();
  if (readError) throw readError;

  if (existing) {
    const updates: Record<string, string | null> = {};
    if (author && existing.author !== author) updates.author = author;
    if (summary !== (existing.summary || "")) updates.summary = summary || null;
    if (url && existing.url !== url) updates.url = url;
    if (Object.keys(updates).length) {
      const { data: updated, error } = await supabase
        .from("posts")
        .update(updates)
        .eq("id", existing.id)
        .select(STORY_COLUMNS)
        .single();
      if (error) throw error;
      return updated as PostRecord;
    }
    return existing as PostRecord;
  }

  const { data, error } = await supabase
    .from("posts")
    .insert({ title, author, summary: summary || null, url, slug })
    .select(STORY_COLUMNS)
    .single();
  if (error) throw error;
  return data as PostRecord;
}

async function ensureSubscriberToken(subscribers: SubscriberRow[], email: string, name: string) {
  const key = normalizeEmail(email);
  const existing = subscribers.find((row) => normalizeEmail(row.email) === key);
  if (existing) return existing;

  const { data, error } = await supabase
    .from("subscribers")
    .insert({
      email: key,
      name: name || null,
      subscribed_at: new Date().toISOString(),
    })
    .select("email, name, unsubscribe_token, unsubscribed_at")
    .single();

  if (error || !data) {
    const { data: again, error: readError } = await supabase
      .from("subscribers")
      .select("email, name, unsubscribe_token, unsubscribed_at")
      .eq("email", key)
      .maybeSingle();
    if (readError || !again) throw error || readError || new Error("Could not store an unsubscribe token.");
    subscribers.push(again as SubscriberRow);
    return again as SubscriberRow;
  }

  subscribers.push(data as SubscriberRow);
  return data as SubscriberRow;
}

function publicBody(result: {
  email_status?: string;
  message?: string;
  missing?: string[];
  sent?: number;
  failed?: number;
  recipient_count?: number;
  reason?: string;
}) {
  return {
    email_status: result.email_status || "skipped",
    message: result.message || "Story email skipped.",
    missing: result.missing || [],
    sent: result.sent || 0,
    failed: result.failed || 0,
    ...(typeof result.recipient_count === "number" ? { recipient_count: result.recipient_count } : {}),
  };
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

  const allowed = await authorize(req);
  if (!allowed) {
    return jsonResponse({ error: "Unauthorized" }, 401);
  }

  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON payload." }, 400);
  }

  const payload = (body.post && typeof body.post === "object" ? body.post : body) as Record<string, unknown>;
  const rawId = body.post_id ?? payload.post_id ?? payload.id;
  const postId = Number(rawId);
  const dryRun = body.dry_run === true || payload.dry_run === true;
  const notify = body.notify !== false && payload.notify !== false;

  try {
    const post = Number.isFinite(postId) && postId > 0
      ? await loadPostById(postId)
      : await fetchOrCreatePost({
        title: String(payload.title || ""),
        author: String(payload.author || ""),
        summary: String(payload.summary || payload.excerpt || ""),
        url: String(payload.url || ""),
        slug: String(payload.slug || ""),
      });

    if (!post) {
      return jsonResponse({ error: "Story not found." }, 404);
    }

    const [profiles, subscribers] = await Promise.all([
      loadPages("profiles", "id, email, display_name, email_notifications, is_active"),
      loadPages<SubscriberRow>("subscribers", "email, name, unsubscribe_token, unsubscribed_at"),
    ]);

    let claimedAt = "";
    const result = await deliverStoryNotify(
      {
        post,
        profiles,
        subscribers,
        notify,
        resendApiKey: RESEND_API_KEY,
        resendFromEmail: RESEND_FROM_EMAIL,
        dryRun,
      },
      {
        claim: async () => {
          const now = new Date().toISOString();
          const { data, error } = await supabase
            .from("posts")
            .update({ notified_at: now })
            .eq("id", post.id)
            .is("notified_at", null)
            .select("id")
            .maybeSingle();
          if (error) throw error;
          claimedAt = data ? now : "";
          return Boolean(data);
        },
        release: async () => {
          if (!claimedAt) return;
          await supabase
            .from("posts")
            .update({ notified_at: null })
            .eq("id", post.id)
            .eq("notified_at", claimedAt);
        },
        deliver: async (batch) => {
          const addressed: string[] = [];
          const messages = [];
          let failed = 0;
          for (const recipient of batch) {
            let token = recipient.token;
            if (!token) {
              const row = await ensureSubscriberToken(subscribers, recipient.email, recipient.name);
              if (!row.unsubscribed_at) token = row.unsubscribe_token;
            }
            if (!token) {
              failed += 1;
              continue;
            }
            const link = unsubscribeLink(token, SUPABASE_URL);
            const mail = buildNewStoryEmail({
              title: post.title,
              slug: post.slug,
              url: post.url,
              excerpt: post.excerpt,
              summary: post.summary,
              category: post.category,
              author: post.author,
              author_anonymous: post.author_anonymous,
              tags: post.tags,
              read_time_minutes: post.read_time_minutes,
              cover_image_url: post.cover_image_url,
              caption: post.cover_image_caption,
              credit: post.cover_image_credit,
              name: recipient.name,
              email: recipient.email,
              unsubscribeUrl: link,
            });
            addressed.push(recipient.email);
            messages.push({
              from: RESEND_FROM_EMAIL,
              to: [recipient.email],
              subject: mail.subject,
              html: mail.html,
              text: mail.text,
              headers: {
                "List-Unsubscribe": `<${link}>`,
                "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
              },
            });
          }

          if (!messages.length) return { sent: 0, failed };
          const result = await deliverMessages(post.id, messages, addressed);
          return { sent: result.sent, failed: failed + result.failed };
        },
        pause: () => sleep(250),
      },
    );

    return jsonResponse(publicBody(result));
  } catch (error) {
    const message = error instanceof Error ? error.message : "failed";
    if (message === "Post title, author, and URL are required.") {
      return jsonResponse({ error: message }, 400);
    }
    console.error("notify-subscribers error", message);
    return jsonResponse({ error: "Failed to send notifications." }, 500);
  }
});
