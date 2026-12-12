import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { buildNewStoryEmail, unsubscribeLink } from "../_shared/email.js";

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
const BATCH_SIZE = 50;
const STORY_COLUMNS =
  "id, title, author, slug, summary, excerpt, url, category, read_time_minutes, cover_image_url, cover_image_caption, cover_image_credit";

type PostRecord = {
  id: number;
  title: string;
  author: string | null;
  slug: string;
  summary: string | null;
  excerpt?: string | null;
  url: string;
  category?: string | null;
  read_time_minutes?: number | null;
  cover_image_url?: string | null;
  cover_image_caption?: string | null;
  cover_image_credit?: string | null;
};

type Subscriber = {
  email: string;
  unsubscribe_token: string | null;
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  });
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .trim();
}

function storyMail(post: PostRecord, token: string) {
  const link = unsubscribeLink(token, SUPABASE_URL);
  return {
    link,
    mail: buildNewStoryEmail({
      title: post.title,
      slug: post.slug,
      url: post.url,
      excerpt: post.excerpt,
      summary: post.summary,
      category: post.category,
      read_time_minutes: post.read_time_minutes,
      cover_image_url: post.cover_image_url,
      caption: post.cover_image_caption,
      credit: post.cover_image_credit,
      unsubscribeUrl: link,
    }),
  };
}

async function fetchActiveSubscribers() {
  const rows: Subscriber[] = [];
  const pageSize = 1000;
  let from = 0;

  while (true) {
    const { data, error } = await supabase
      .from("subscribers")
      .select("email, unsubscribe_token")
      .is("unsubscribed_at", null)
      .range(from, from + pageSize - 1);

    if (error) {
      throw error;
    }

    if (!data || data.length === 0) {
      break;
    }

    rows.push(...data.map((row) => ({
      email: row.email,
      unsubscribe_token: row.unsubscribe_token ?? null,
    })));
    if (data.length < pageSize) {
      break;
    }

    from += pageSize;
  }

  return rows;
}

async function ensureUnsubscribeToken(subscriber: Subscriber) {
  if (subscriber.unsubscribe_token) return subscriber.unsubscribe_token;
  const token = crypto.randomUUID();
  const { error } = await supabase
    .from("subscribers")
    .update({ unsubscribe_token: token })
    .eq("email", subscriber.email);
  if (error) throw error;
  subscriber.unsubscribe_token = token;
  return token;
}

async function fetchSentEmails(postId: number) {
  const { data, error } = await supabase
    .from("email_logs")
    .select("email, status")
    .eq("post_id", postId);

  if (error) {
    throw error;
  }

  const sent = new Set<string>();
  (data || []).forEach((row) => {
    if (row.status === "sent" || row.status === "success") {
      sent.add(row.email);
    }
  });

  return sent;
}

function chunkArray<T>(items: T[], size: number) {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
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

  const { data: existing } = await supabase
    .from("posts")
    .select(STORY_COLUMNS)
    .eq("slug", slug)
    .maybeSingle();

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

  if (error) {
    throw error;
  }

  return data as PostRecord;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  if (ADMIN_PUBLISH_KEY) {
    const providedKey = req.headers.get("x-admin-key") || "";
    if (providedKey !== ADMIN_PUBLISH_KEY) {
      return jsonResponse({ error: "Unauthorized" }, 401);
    }
  }

  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return jsonResponse({ error: "Supabase service role key is missing." }, 500);
  }

  if (!RESEND_API_KEY || !RESEND_FROM_EMAIL) {
    return jsonResponse({
      error: "Resend API key or from email is missing.",
      missing: [
        ...(!RESEND_API_KEY ? ["RESEND_API_KEY"] : []),
        ...(!RESEND_FROM_EMAIL ? ["RESEND_FROM_EMAIL"] : []),
      ],
    }, 500);
  }

  let payload: Record<string, string> = {};
  try {
    const body = await req.json();
    payload = body?.post ? body.post : body;
  } catch {
    return jsonResponse({ error: "Invalid JSON payload." }, 400);
  }

  try {
    const post = await fetchOrCreatePost(payload);
    const sentAlready = await fetchSentEmails(post.id);
    const subscribers = await fetchActiveSubscribers();
    const targets = subscribers.filter((row) => !sentAlready.has(row.email));

    if (targets.length === 0) {
      return jsonResponse({
        message: "No new subscribers to notify.",
        post_id: post.id,
        sent: 0,
        skipped: sentAlready.size,
        failed: 0,
      });
    }

    const batches = chunkArray(targets, BATCH_SIZE);
    let sentCount = 0;
    let failedCount = 0;

    for (const batch of batches) {
      const emailPayload = await Promise.all(batch.map(async (subscriber) => {
        const token = await ensureUnsubscribeToken(subscriber);
        const { link, mail } = storyMail(post, token);
        return {
          from: RESEND_FROM_EMAIL,
          to: [subscriber.email],
          subject: mail.subject,
          html: mail.html,
          text: mail.text,
          headers: {
            "List-Unsubscribe": `<${link}>`,
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          },
        };
      }));

      const response = await fetch(RESEND_BATCH_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${RESEND_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(emailPayload),
      });

      const logs: { post_id: number; email: string; status: string }[] = [];

      if (!response.ok) {
        failedCount += batch.length;
        batch.forEach((subscriber) => logs.push({
          post_id: post.id,
          email: subscriber.email,
          status: "failed",
        }));
        await supabase.from("email_logs").insert(logs);
        continue;
      }

      const result = await response.json().catch(() => ({}));
      const data = Array.isArray(result?.data) ? result.data : [];

      batch.forEach((subscriber, index) => {
        const entry = data[index];
        const status = entry && entry.id ? "sent" : "failed";
        if (status === "sent") {
          sentCount += 1;
        } else {
          failedCount += 1;
        }
        logs.push({ post_id: post.id, email: subscriber.email, status });
      });

      if (logs.length) {
        await supabase.from("email_logs").insert(logs);
      }

      await sleep(250);
    }

    return jsonResponse({
      message: "Email notifications processed.",
      post_id: post.id,
      sent: sentCount,
      skipped: sentAlready.size,
      failed: failedCount,
    });
  } catch (error) {
    console.error("notify-subscribers error", error instanceof Error ? error.message : "failed");
    return jsonResponse({ error: "Failed to send notifications." }, 500);
  }
});
