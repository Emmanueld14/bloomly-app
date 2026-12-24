/**
 * Public RSS for published stories. Reads the same rows the story page can read.
 * No photographer credit is included.
 */

const SITE = "https://bloomly.co.ke";
const SUPABASE_URL = "https://xmhyjttyarskimsxcfhl.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhtaHlqdHR5YXJza2ltc3hjZmhsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjkzNDA0MjMsImV4cCI6MjA4NDkxNjQyM30.FlKaDDdR7FebbrrYQ8yNfelpQAeO4KZfGeSZEMoRMW4";

function escapeXml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function descriptionOf(post) {
  const text = String(post.excerpt || post.summary || "").replace(/\s+/g, " ").trim();
  return text || "A story on Bloomly.";
}

function itemXml(post) {
  const slug = String(post.slug || "").trim();
  if (!slug) return "";
  const link = SITE + "/story/" + encodeURIComponent(slug);
  const author = String(post.author || "").trim();
  let published = "";
  if (post.published_at) {
    const date = new Date(post.published_at);
    if (!Number.isNaN(date.getTime())) published = date.toUTCString();
  }
  return [
    "    <item>",
    "      <title>" + escapeXml(post.title || "Story") + "</title>",
    "      <link>" + escapeXml(link) + "</link>",
    "      <guid>" + escapeXml(link) + "</guid>",
    "      <description>" + escapeXml(descriptionOf(post)) + "</description>",
    published ? "      <pubDate>" + escapeXml(published) + "</pubDate>" : "",
    author ? "      <dc:creator>" + escapeXml(author) + "</dc:creator>" : "",
    "    </item>",
  ].filter(Boolean).join("\n");
}

async function publishedStories() {
  const query = new URL(SUPABASE_URL + "/rest/v1/posts");
  query.searchParams.set("select", "title,slug,excerpt,summary,author,published_at,status,published,category,category_slug");
  query.searchParams.set("status", "eq.published");
  query.searchParams.set("published", "eq.true");
  query.searchParams.set("order", "published_at.desc.nullslast");
  query.searchParams.set("limit", "50");
  const response = await fetch(query, {
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: "Bearer " + SUPABASE_ANON_KEY,
      Accept: "application/json",
    },
  });
  if (!response.ok) return [];
  const rows = await response.json();
  if (!Array.isArray(rows)) return [];
  return rows.filter((row) => row && row.slug && row.status === "published" && row.published !== false && !isOpportunity(row));
}

function isOpportunity(post) {
  const slug = String((post && (post.category_slug || post.category)) || "")
    .trim()
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (slug === "opportunities") return true;
  return String((post && post.category) || "").trim().toLowerCase() === "opportunities";
}

export async function onRequest(context) {
  if (context.request.method !== "GET" && context.request.method !== "HEAD") {
    return new Response("Method not allowed", { status: 405 });
  }
  let items = [];
  try {
    const rows = await publishedStories();
    items = rows.map(itemXml).filter(Boolean);
  } catch {
    items = [];
  }
  const xml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    "  <channel>",
    "    <title>Bloomly Stories</title>",
    "    <link>" + SITE + "/blog/</link>",
    "    <description>Honest reflections and gentle guides for young people in Kenya.</description>",
    items.join("\n"),
    "  </channel>",
    "</rss>",
    "",
  ].join("\n");
  return new Response(context.request.method === "HEAD" ? null : xml, {
    status: 200,
    headers: {
      "content-type": "application/rss+xml; charset=utf-8",
      "cache-control": "public, max-age=300",
    },
  });
}
