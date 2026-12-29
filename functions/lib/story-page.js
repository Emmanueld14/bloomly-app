/**
 * First-paint HTML for /story/:slug.
 * The open story's own cover is the only image written into the hero.
 * No display-cover stand-in and no category placeholder.
 */

const CATEGORIES = [
  { slug: "reflections", label: "Reflections" },
  { slug: "school-study", label: "School & Study" },
  { slug: "poetry", label: "Poetry" },
  { slug: "guides", label: "Guides" },
  { slug: "opportunities", label: "Opportunities" },
];

function isOpportunity(post) {
  let slug = String((post && (post.category_slug || post.category)) || "")
    .trim()
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (slug === "opportunities") return true;
  return String((post && post.category) || "").trim().toLowerCase() === "opportunities";
}

function escapeHtml(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function wordCount(text) {
  const match = String(text || "").trim().match(/\S+/g);
  return match ? match.length : 0;
}

function readingMinutes(text) {
  return Math.max(1, Math.round(wordCount(text) / 220));
}

function tagsOf(post) {
  return Array.isArray(post && post.tags) ? post.tags.filter(Boolean) : [];
}

function isAnonymous(post) {
  if (post && post.author_anonymous === true) return true;
  if (tagsOf(post).indexOf("anonymous") !== -1) return true;
  return /^anonymous$/i.test(String((post && post.author) || "").trim());
}

export function categoryFor(post) {
  let slug = String((post && (post.category_slug || post.category)) || "")
    .trim()
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (slug === "school-and-study") slug = "school-study";
  if (slug === "tips") slug = "guides";
  for (let i = 0; i < CATEGORIES.length; i += 1) {
    if (CATEGORIES[i].slug === slug || CATEGORIES[i].label.toLowerCase() === String((post && post.category) || "").trim().toLowerCase()) {
      return CATEGORIES[i];
    }
  }
  return CATEGORIES[0];
}

export function authorName(post) {
  if (isAnonymous(post)) return "Anonymous";
  const name = String((post && post.author) || "").trim();
  return name || "Manuel Muhunami";
}

function displayMinutes(post, card) {
  const stored = Number(post && post.read_time_minutes);
  if (stored > 0) return stored;
  const body = card ? "" : String((post && post.content) || "");
  const text = (body + " " + String((post && (post.excerpt || post.summary)) || "")).trim();
  if (!text) return 0;
  return readingMinutes(text);
}

export function storyCoverUrl(post) {
  const value = String((post && post.cover_image_url) || "").trim();
  if (/^https:\/\//i.test(value)) return value;
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  return "";
}

function coverMeta(post) {
  const caption = String((post && post.cover_image_caption) || "").trim();
  const credit = String((post && post.cover_image_credit) || "").trim();
  if (!caption || !credit) return "";
  return caption + " · " + credit.replace(/\s*·\s*/g, ", ");
}

function withUnsplashParams(url) {
  const value = String(url || "");
  if (value.indexOf("images.unsplash.com/") === -1) return value;
  let hash = "";
  const hashAt = value.indexOf("#");
  let base = value;
  if (hashAt !== -1) {
    hash = value.slice(hashAt);
    base = value.slice(0, hashAt);
  }
  const queryAt = base.indexOf("?");
  const path = queryAt === -1 ? base : base.slice(0, queryAt);
  const query = queryAt === -1 ? "" : base.slice(queryAt + 1);
  const parts = query ? query.split("&").filter(Boolean) : [];
  function has(key) {
    return parts.some((part) => part.split("=")[0] === key);
  }
  if (!has("w")) parts.push("w=1200");
  if (!has("q")) parts.push("q=80");
  if (!has("auto")) parts.push("auto=format");
  return path + "?" + parts.join("&") + hash;
}

function safeImageUrl(url) {
  const value = String(url || "").trim();
  if (/^https:\/\//i.test(value)) return value;
  if (value.startsWith("/") && !value.startsWith("//")) return value;
  return "";
}

function imageHtml(raw) {
  const match = String(raw || "").match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)$/);
  if (!match) return "";
  const url = withUnsplashParams(safeImageUrl(match[2]));
  if (!url) return "";
  const caption = match[3] || match[1] || "";
  let figure = '<figure class="story-inline-photo"><img src="' + escapeHtml(url) + '" alt="' + escapeHtml(match[1] || "") + '" loading="lazy" decoding="async" width="1600" height="900">';
  if (caption) figure += "<figcaption>" + escapeHtml(caption) + "</figcaption>";
  return figure + "</figure>";
}

function inlineMarkdown(escaped) {
  return escaped
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[\s(])\*([^*]+)\*(?=$|[\s).,;:!?])/g, "$1<em>$2</em>");
}

function renderRich(raw) {
  const parts = String(raw || "").split(/(!\[[^\]]*\]\([^)]+\))/g);
  return parts.map((part) => {
    if (part.charAt(0) === "!" && part.charAt(1) === "[") {
      return imageHtml(part) || inlineMarkdown(escapeHtml(part));
    }
    return inlineMarkdown(escapeHtml(part));
  }).join("");
}

export function renderMarkdown(src) {
  const blocks = String(src || "").replace(/\r\n/g, "\n").split(/\n{2,}/);
  return blocks.map((block) => {
    const trimmed = block.split("\n").map((line) => line.trim()).filter((line) => line.length);
    if (!trimmed.length) return "";
    if (trimmed.length === 1 && trimmed[0].charAt(0) === "!" && trimmed[0].charAt(1) === "[") {
      return imageHtml(trimmed[0]) || "<p>" + renderRich(trimmed[0]) + "</p>";
    }
    if (trimmed.every((line) => line.indexOf("### ") === 0)) {
      return trimmed.map((line) => "<h3>" + inlineMarkdown(escapeHtml(line.slice(4))) + "</h3>").join("");
    }
    if (trimmed.every((line) => line.indexOf("## ") === 0)) {
      return trimmed.map((line) => "<h2>" + inlineMarkdown(escapeHtml(line.slice(3))) + "</h2>").join("");
    }
    if (trimmed.every((line) => line.indexOf("> ") === 0 || line === ">")) {
      const quote = trimmed.map((line) => inlineMarkdown(escapeHtml(line.replace(/^>\s?/, "")))).join("<br>");
      return "<blockquote><p>" + quote + "</p></blockquote>";
    }
    if (trimmed.every((line) => line.indexOf("- ") === 0)) {
      return "<ul>" + trimmed.map((line) => "<li>" + renderRich(line.slice(2)) + "</li>").join("") + "</ul>";
    }
    return "<p>" + trimmed.map((line) => renderRich(line)).join("<br>") + "</p>";
  }).join("");
}

export function followingStories(posts, slug, count) {
  const limit = count || 3;
  const current = String(slug || "");
  const currentPost = (posts || []).find((item) => item && item.slug === current);
  if (currentPost && isOpportunity(currentPost)) return [];
  const list = (posts || []).filter((item) => item && item.slug && item.status === "published" && item.published !== false && !isOpportunity(item));
  if (list.length < 2 || !current) return [];
  let index = -1;
  for (let i = 0; i < list.length; i += 1) {
    if (list[i].slug === current) {
      index = i;
      break;
    }
  }
  const out = [];
  for (let step = 1; step < list.length && out.length < limit; step += 1) {
    const item = list[(index === -1 ? step - 1 : index + step) % list.length];
    if (!item || item.slug === current) continue;
    if (out.some((picked) => picked.slug === item.slug)) continue;
    out.push(item);
  }
  return out;
}

function formatWhen(iso) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-GB", {
    timeZone: "Africa/Nairobi",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function locationFor(post) {
  return String((post && (post.location || post.author_location)) || "").trim();
}

function kickerHtml(post) {
  const category = categoryFor(post);
  const minutes = displayMinutes(post, false);
  const when = formatWhen(post && (post.published_at || post.created_at));
  const parts = [];
  if (category && category.label) {
    parts.push('<span class="tag-clay">' + escapeHtml(category.label) + "</span>");
  }
  if (when) parts.push('<span class="story-date">' + escapeHtml(when) + "</span>");
  if (minutes > 0) parts.push('<span class="story-time">' + minutes + " min read</span>");
  if (!parts.length) return "";
  return '<p class="story-kicker">' + parts.join('<span class="story-kicker-sep" aria-hidden="true"> · </span>') + "</p>";
}

function readerActionsHtml(slug) {
  const safe = escapeHtml(slug || "");
  return '<div class="story-card-actions"><button type="button" class="story-heart" data-heart-for="' + safe + '" data-story-like aria-pressed="false" aria-label="Like this story, 0 likes"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 4.6-7 9-7 9z"/></svg><span data-heart-count>0</span></button><button type="button" class="story-share" data-story-share="' + safe + '" aria-haspopup="dialog" aria-expanded="false" aria-label="Share this story"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="M16 6l-4-4-4 4"/><path d="M12 2v14"/></svg></button></div>';
}

function heroHtml(post) {
  const cover = storyCoverUrl(post);
  if (!cover) return "";
  const meta = coverMeta(post);
  const alt = String((post && post.title) || "").trim() || "Story cover";
  return '<figure class="story-hero-photo"><img src="' + escapeHtml(cover) + '" alt="' + escapeHtml(alt) + '" loading="eager" fetchpriority="high" decoding="async" width="1600" height="900">' +
    (meta ? '<figcaption class="story-photo-meta">' + escapeHtml(meta) + "</figcaption>" : "") +
    "</figure>";
}

export function articleHtml(post) {
  const name = authorName(post);
  const blurb = String((post && (post.excerpt || post.summary)) || "").trim();
  const place = locationFor(post);
  let byline = '<div class="story-byline-row"><p class="story-byline">By <a class="story-author" href="/blog/?author=' + encodeURIComponent(name) + '">' + escapeHtml(name) + "</a>";
  if (place) byline += '<span class="story-byline-sep" aria-hidden="true"> · </span><span class="story-location">' + escapeHtml(place) + "</span>";
  byline += "</p>" + readerActionsHtml(post && post.slug) + "</div>";
  return '<header class="story-masthead">' +
    kickerHtml(post) +
    "<h1>" + escapeHtml(post.title || "Untitled") + "</h1>" +
    (blurb ? '<p class="story-reader-excerpt">' + escapeHtml(blurb) + "</p>" : "") +
    byline +
    "</header>" +
    heroHtml(post) +
    '<div class="article-body">' + renderMarkdown(post.content || "") + "</div>";
}

export function nextStoriesHtml(posts) {
  const list = posts || [];
  if (!list.length) return "";
  const items = list.map((post) => {
    const href = "/story/" + encodeURIComponent(post.slug || "");
    const cover = storyCoverUrl(post);
    const category = categoryFor(post);
    const minutes = displayMinutes(post, true);
    const thumb = cover
      ? '<img src="' + escapeHtml(cover) + '" alt="" width="96" height="64" loading="lazy" decoding="async">'
      : "";
    return '<li><a class="story-next-link" href="' + escapeHtml(href) + '">' +
      thumb +
      '<span class="story-next-copy"><span class="tag-clay">' + escapeHtml(category.label) + "</span>" +
      '<span class="story-next-title">' + escapeHtml(post.title || "Untitled") + "</span>" +
      '<span class="story-next-meta">' + minutes + " min read</span></span></a></li>";
  }).join("");
  const heading = list.length > 1 ? "Next stories" : "Next story";
  return '<section class="story-next" id="story-next"><div class="container"><h2>' + heading + '</h2><ul class="story-next-list">' + items + "</ul></div></section>";
}

function replaceMarked(html, start, end, inner) {
  if (!html.includes(start) || !html.includes(end)) return html;
  return html.replace(new RegExp(start + "[\\s\\S]*?" + end), start + "\n" + inner + "\n    " + end);
}

export function paintStoryDocument(html, post, following) {
  if (!post || !post.slug) return html;
  const slug = String(post.slug);
  let next = html;
  next = next.replace('id="story-post" data-post-id=""', 'id="story-post" data-post-id="' + escapeHtml(slug) + '"');
  if (next.includes('id="story-mount"') && !next.includes("data-rendered-slug=")) {
    next = next.replace('id="story-mount"', 'id="story-mount" data-rendered-slug="' + escapeHtml(slug) + '"');
  }
  const body = articleHtml(post);
  const marked = replaceMarked(next, "<!-- bloomly:story-body:start -->", "<!-- bloomly:story-body:end -->", "          " + body);
  next = marked === next ? next.replace('<p class="story-reader-missing">Opening this story…</p>', body) : marked;
  const cover = storyCoverUrl(post);
  if (cover && next.includes("</head>") && !next.includes('rel="preload" as="image"')) {
    next = next.replace("</head>", '    <link rel="preload" as="image" href="' + escapeHtml(cover) + '">\n</head>');
  }
  const links = nextStoriesHtml(following);
  if (links) {
    next = replaceMarked(next, "<!-- bloomly:story-next:start -->", "<!-- bloomly:story-next:end -->", "    " + links);
  }
  return next;
}
