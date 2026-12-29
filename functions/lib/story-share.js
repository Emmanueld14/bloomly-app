/**
 * Share tags for /story/:slug, with ?slug= as a fallback.
 * Uses the public anon key, so only rows the public policy already exposes
 * (published stories) can appear in a card. No photographer credit is added.
 * The same response includes the article, so the body is in the first HTML.
 */
import { followingStories, paintStoryDocument } from "./story-page.js";
import { storyCardImageUrl } from "./story-card.js";

const SITE = "https://bloomly.co.ke";
const FALLBACK_IMAGE = SITE + "/og-image.png";
const SUPABASE_URL = "https://xmhyjttyarskimsxcfhl.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhtaHlqdHR5YXJza2ltc3hjZmhsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjkzNDA0MjMsImV4cCI6MjA4NDkxNjQyM30.FlKaDDdR7FebbrrYQ8yNfelpQAeO4KZfGeSZEMoRMW4";
const SLUG_RE = /^[A-Za-z0-9-]{1,160}$/;

function escapeAttr(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function blurb(value) {
  const clean = String(value || "").replace(/\s+/g, " ").trim();
  if (!clean) return "A story on Bloomly for young people in Kenya.";
  if (clean.length <= 160) return clean;
  const cut = clean.slice(0, 157);
  const space = cut.lastIndexOf(" ");
  return (space > 80 ? cut.slice(0, space) : cut).replace(/[.,;:]+$/, "") + "…";
}

function slugFromPageUrl(url) {
  const path = url.pathname.replace(/\/+$/, "");
  const parts = path.split("/").filter(Boolean);
  if (parts[0] === "story" && parts[1] && parts[1] !== "index.html") {
    try {
      return decodeURIComponent(parts[1]);
    } catch {
      return parts[1];
    }
  }
  return url.searchParams.get("slug");
}

function storyUrl(slug) {
  if (!slug || !SLUG_RE.test(slug)) return SITE + "/story/";
  return SITE + "/story/" + encodeURIComponent(slug);
}

function isAnonymous(post) {
  if (post && post.author_anonymous === true) return true;
  const tags = Array.isArray(post && post.tags) ? post.tags : [];
  if (tags.indexOf("anonymous") !== -1) return true;
  return /^anonymous$/i.test(String((post && post.author) || "").trim());
}

function authorName(post) {
  if (isAnonymous(post)) return "";
  return String((post && post.author) || "").trim() || "Manuel Muhunami";
}

function metaBlock(meta) {
  const title = escapeAttr(meta.title);
  const description = escapeAttr(meta.description);
  const image = escapeAttr(meta.image);
  const url = escapeAttr(meta.url);
  const type = escapeAttr(meta.type || "website");
  const alt = escapeAttr(meta.alt || "Bloomly");
  return [
    `<meta name="description" content="${description}">`,
    `<link rel="canonical" href="${url}">`,
    `<meta property="og:title" content="${title}">`,
    `<meta property="og:description" content="${description}">`,
    `<meta property="og:type" content="${type}">`,
    `<meta property="og:url" content="${url}">`,
    `<meta property="og:image" content="${image}">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta property="og:image:alt" content="${alt}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${title}">`,
    `<meta name="twitter:description" content="${description}">`,
    `<meta name="twitter:image" content="${image}">`,
  ].join("\n    ");
}

function replaceShareMeta(html, block) {
  const start = "<!-- bloomly:share-meta:start -->";
  const end = "<!-- bloomly:share-meta:end -->";
  const wrapped = `${start}\n    ${block}\n    ${end}`;
  if (html.includes(start) && html.includes(end)) {
    return html.replace(new RegExp(`${start}[\\s\\S]*?${end}`), wrapped);
  }
  if (html.includes("</head>")) {
    return html.replace("</head>", `    ${wrapped}\n</head>`);
  }
  return html;
}

function articleJsonLd(post, meta) {
  const headline = String(post.seo_title || "").trim() || String(post.title || "Story").trim() || "Story";
  const data = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline,
    description: meta.description,
    image: meta.image,
    mainEntityOfPage: meta.url,
  };
  const name = authorName(post);
  if (name) data.author = { "@type": "Person", name };
  if (post.published_at) data.datePublished = post.published_at;
  return JSON.stringify(data).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}

function upsertJsonLd(html, json) {
  const tag = json
    ? `<script type="application/ld+json" id="bloomly-article-jsonld">${json}</script>`
    : "";
  const existing = /<script type="application\/ld\+json" id="bloomly-article-jsonld">[\s\S]*?<\/script>/;
  if (existing.test(html)) return html.replace(existing, tag);
  if (!tag || !html.includes("</head>")) return html;
  return html.replace("</head>", `    ${tag}\n</head>`);
}

const STORY_COLUMNS = "title,slug,excerpt,summary,content,category,category_slug,author,author_anonymous,tags,read_time_minutes,cover_image_url,cover_image_caption,cover_image_credit,status,published,published_at,seo_title,meta_description";
const CARD_COLUMNS = "title,slug,excerpt,summary,category,category_slug,author,tags,read_time_minutes,cover_image_url,status,published,published_at";

async function fetchPosts(select, extra) {
  const query = new URL(SUPABASE_URL + "/rest/v1/posts");
  query.searchParams.set("select", select);
  Object.keys(extra || {}).forEach((key) => {
    query.searchParams.set(key, extra[key]);
  });
  const response = await fetch(query, {
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: "Bearer " + SUPABASE_ANON_KEY,
      Accept: "application/json",
    },
  });
  if (!response.ok) return null;
  const rows = await response.json();
  return Array.isArray(rows) ? rows : null;
}

async function fetchPublishedStory(slug) {
  const clean = String(slug || "").trim();
  if (!SLUG_RE.test(clean)) return null;
  const slugs = clean.endsWith("-") ? [clean] : [clean, clean + "-"];
  const filter = { slug: "in.(" + slugs.join(",") + ")", status: "eq.published" };
  let rows = await fetchPosts(STORY_COLUMNS, filter);
  if (!rows) rows = await fetchPosts(STORY_COLUMNS.replace(",cover_image_caption,cover_image_credit", ""), filter);
  if (!rows) return null;
  const published = rows.filter((row) => row && row.status === "published" && row.published !== false);
  return published.find((row) => row.slug === clean) || published[0] || null;
}

async function fetchStoryPool() {
  const filter = { status: "eq.published", order: "published_at.desc", limit: "24" };
  let rows = await fetchPosts(CARD_COLUMNS, filter);
  if (!rows) return [];
  return rows.filter((row) => row && row.status === "published" && row.published !== false && !isOpportunity(row));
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

function storyMetaFromPost(post) {
  const storyTitle = String(post.title || "Story").trim() || "Story";
  const seo = String(post.seo_title || "").trim();
  const custom = String(post.meta_description || "").trim();
  const image = storyCardImageUrl("story", post.slug || "");
  return {
    title: seo || storyTitle + " · Bloomly",
    description: custom || blurb(post.excerpt || post.summary),
    image,
    url: storyUrl(post.slug || ""),
    type: "article",
    alt: storyTitle,
  };
}

export async function injectStoryShareMeta(html, pageUrl) {
  const url = typeof pageUrl === "string" ? new URL(pageUrl) : pageUrl;
  const slug = slugFromPageUrl(url);
  let meta = {
    title: "Story · Bloomly",
    description: "A story on Bloomly for young people in Kenya.",
    image: slug ? storyCardImageUrl("story", slug) : FALLBACK_IMAGE,
    url: storyUrl(slug),
    type: "article",
    alt: "Bloomly",
  };
  let post = null;
  let following = [];
  if (slug) {
    try {
      const [story, pool] = await Promise.all([fetchPublishedStory(slug), fetchStoryPool()]);
      post = story;
      if (post) {
        meta = storyMetaFromPost(post);
        following = isOpportunity(post) ? [] : followingStories(pool, post.slug, 3);
      }
    } catch {
      /* keep the shell; the reader can still fill it */
    }
  }
  let next = replaceShareMeta(html, metaBlock(meta));
  next = upsertJsonLd(next, post ? articleJsonLd(post, meta) : "");
  next = next.replace(/<title>[^<]*<\/title>/, "<title>" + escapeAttr(meta.title) + "</title>");
  if (post && post.content) next = paintStoryDocument(next, post, following);
  return next;
}
