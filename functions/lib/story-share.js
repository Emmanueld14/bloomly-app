/**
 * Share tags for /story/?slug=
 * Uses the public anon key, so only rows the public policy already exposes
 * (published stories) can appear in a card. No photographer credit is added.
 */

const SITE = "https://bloomly.co.ke";
const FALLBACK_IMAGE = SITE + "/og-image.png";
const SUPABASE_URL = "https://xmhyjttyarskimsxcfhl.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhtaHlqdHR5YXJza2ltc3hjZmhsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjkzNDA0MjMsImV4cCI6MjA4NDkxNjQyM30.FlKaDDdR7FebbrrYQ8yNfelpQAeO4KZfGeSZEMoRMW4";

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

async function fetchPublishedStory(slug) {
  const clean = String(slug || "").trim();
  if (!/^[A-Za-z0-9-]{1,160}$/.test(clean)) return null;
  const slugs = clean.endsWith("-") ? [clean] : [clean, clean + "-"];
  const query = new URL(SUPABASE_URL + "/rest/v1/posts");
  query.searchParams.set("select", "title,slug,excerpt,summary,cover_image_url,status,published");
  query.searchParams.set("slug", "in.(" + slugs.join(",") + ")");
  const response = await fetch(query, {
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: "Bearer " + SUPABASE_ANON_KEY,
      Accept: "application/json",
    },
  });
  if (!response.ok) return null;
  const rows = await response.json();
  if (!Array.isArray(rows)) return null;
  const published = rows.filter((row) => row && row.status === "published" && row.published !== false);
  return published.find((row) => row.slug === clean) || published[0] || null;
}

function storyMetaFromPost(post) {
  const name = String(post.title || "Story").trim();
  let image = String(post.cover_image_url || "").trim();
  if (!/^https?:\/\//i.test(image)) image = FALLBACK_IMAGE;
  const slug = post.slug || "";
  return {
    title: name + " · Bloomly",
    description: blurb(post.excerpt || post.summary),
    image,
    url: SITE + "/story/?slug=" + encodeURIComponent(slug),
    type: "article",
    alt: name,
  };
}

export async function injectStoryShareMeta(html, pageUrl) {
  const url = typeof pageUrl === "string" ? new URL(pageUrl) : pageUrl;
  const slug = url.searchParams.get("slug");
  let meta = {
    title: "Story · Bloomly",
    description: "A story on Bloomly for young people in Kenya.",
    image: FALLBACK_IMAGE,
    url: SITE + "/story/",
    type: "article",
    alt: "Bloomly",
  };
  if (slug) {
    try {
      const post = await fetchPublishedStory(slug);
      if (post) meta = storyMetaFromPost(post);
    } catch {
      /* keep the fallback card */
    }
  }
  let next = replaceShareMeta(html, metaBlock(meta));
  next = next.replace(/<title>[^<]*<\/title>/, "<title>" + escapeAttr(meta.title) + "</title>");
  return next;
}
