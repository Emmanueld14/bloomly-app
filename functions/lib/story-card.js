/**
 * Literary magazine story cards for Open Graph and downloads.
 * Landscape 1200×630 is the public card. Portrait 1080×1350 is a share extra.
 * Lettering covers are contained on a cream matte. Photographs may cover-crop.
 * No like count. Missing fields are omitted or replaced with a short fallback.
 */
import { decodePng, encodePng } from "./png-codec.js";
import { STORY_CARD_ATLAS } from "./story-card-atlas.js";
import { categoryFor } from "./story-page.js";
import { decodeJpeg } from "./vendor/jpeg-decoder.js";

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;
export const PORTRAIT_WIDTH = 1080;
export const PORTRAIT_HEIGHT = 1350;
const SITE = "https://bloomly.co.ke";
const SLUG_RE = /^[A-Za-z0-9-]{1,160}$/;
const SUPABASE_URL = "https://xmhyjttyarskimsxcfhl.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhtaHlqdHR5YXJza2ltc3hjZmhsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjkzNDA0MjMsImV4cCI6MjA4NDkxNjQyM30.FlKaDDdR7FebbrrYQ8yNfelpQAeO4KZfGeSZEMoRMW4";

const CREAM = [250, 248, 243, 255];
const MATTE = [243, 235, 221, 255];
const TEAL = [44, 110, 99, 255];
const OCHRE = [217, 154, 78, 255];
const INK = [31, 29, 26, 255];
const MUTED = [92, 87, 79, 255];
const HAIR = [31, 29, 26, 56];

export function storyCardImageUrl(kind, slug) {
  const clean = cleanSlug(slug);
  if (!clean) return SITE + "/og-image.png";
  const folder = kind === "blog" ? "blog" : "story";
  return SITE + "/og/" + folder + "/" + encodeURIComponent(clean) + ".png";
}

export function cardPathLabel(kind, slug) {
  const clean = cleanSlug(slug);
  if (!clean) return "bloomly.co.ke";
  if (kind === "blog") return "bloomly.co.ke/blog/" + clean + "/";
  return "bloomly.co.ke/story/" + clean;
}

function cleanSlug(value) {
  const slug = String(value || "")
    .trim()
    .replace(/\.png$/i, "");
  return SLUG_RE.test(slug) ? slug : "";
}

function fillRect(canvas, x, y, w, h, color) {
  const x0 = Math.max(0, x | 0);
  const y0 = Math.max(0, y | 0);
  const x1 = Math.min(canvas.width, (x + w) | 0);
  const y1 = Math.min(canvas.height, (y + h) | 0);
  for (let py = y0; py < y1; py += 1) {
    let i = (py * canvas.width + x0) * 4;
    for (let px = x0; px < x1; px += 1) {
      canvas.data[i] = color[0];
      canvas.data[i + 1] = color[1];
      canvas.data[i + 2] = color[2];
      canvas.data[i + 3] = color[3];
      i += 4;
    }
  }
}

function blend(canvas, x, y, color, alpha) {
  if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height || alpha <= 0) return;
  const i = (y * canvas.width + x) * 4;
  const a = alpha / 255;
  canvas.data[i] = Math.round(color[0] * a + canvas.data[i] * (1 - a));
  canvas.data[i + 1] = Math.round(color[1] * a + canvas.data[i + 1] * (1 - a));
  canvas.data[i + 2] = Math.round(color[2] * a + canvas.data[i + 2] * (1 - a));
  canvas.data[i + 3] = 255;
}

function fontOf(key) {
  return STORY_CARD_ATLAS.fonts[key];
}

function glyphOf(font, ch) {
  return font.glyphs[ch] || null;
}

function measureText(font, text, tracking) {
  const extra = tracking || 0;
  let width = 0;
  const chars = String(text || "");
  for (let i = 0; i < chars.length; i += 1) {
    const glyph = glyphOf(font, chars[i]);
    if (glyph) width += glyph.adv;
    if (i < chars.length - 1) width += extra;
  }
  return width;
}

function wrapText(font, text, maxWidth, maxLines, tracking) {
  const words = String(text || "")
    .split(/\s+/)
    .filter(Boolean);
  const lines = [];
  let current = "";
  words.forEach((word) => {
    const next = current ? current + " " + word : word;
    if (measureText(font, next, tracking) <= maxWidth) current = next;
    else {
      if (current) lines.push(current);
      current = word;
    }
  });
  if (current) lines.push(current);
  if (lines.length > maxLines) {
    const clipped = lines.slice(0, maxLines);
    let last = clipped[maxLines - 1];
    while (last.length && measureText(font, last + "…", tracking) > maxWidth) last = last.slice(0, -1);
    clipped[maxLines - 1] = last.replace(/[.,;:]+$/, "") + "…";
    return clipped;
  }
  return lines.length ? lines : [""];
}

function drawText(canvas, atlas, font, text, x, y, color, tracking) {
  const extra = tracking || 0;
  let cursor = x;
  const chars = String(text || "");
  for (let n = 0; n < chars.length; n += 1) {
    const glyph = glyphOf(font, chars[n]);
    if (!glyph) continue;
    const gx = Math.round(cursor + glyph.bx);
    const gy = Math.round(y + glyph.by);
    for (let row = 0; row < glyph.h; row += 1) {
      for (let col = 0; col < glyph.w; col += 1) {
        const si = ((glyph.y + row) * atlas.width + (glyph.x + col)) * 4;
        blend(canvas, gx + col, gy + row, color, atlas.data[si + 3]);
      }
    }
    cursor += glyph.adv + extra;
  }
  return cursor - x;
}

function sample(image, x, y) {
  const x0 = Math.max(0, Math.min(image.width - 1, Math.floor(x)));
  const y0 = Math.max(0, Math.min(image.height - 1, Math.floor(y)));
  const x1 = Math.min(image.width - 1, x0 + 1);
  const y1 = Math.min(image.height - 1, y0 + 1);
  const tx = x - x0;
  const ty = y - y0;
  const i00 = (y0 * image.width + x0) * 4;
  const i10 = (y0 * image.width + x1) * 4;
  const i01 = (y1 * image.width + x0) * 4;
  const i11 = (y1 * image.width + x1) * 4;
  const out = [0, 0, 0, 255];
  for (let c = 0; c < 3; c += 1) {
    const top = image.data[i00 + c] * (1 - tx) + image.data[i10 + c] * tx;
    const bot = image.data[i01 + c] * (1 - tx) + image.data[i11 + c] * tx;
    out[c] = Math.round(top * (1 - ty) + bot * ty);
  }
  return out;
}

function nearWhite(r, g, b) {
  return r >= 242 && g >= 242 && b >= 242;
}

export function coverIsLettering(image) {
  if (!image || !image.width || !image.height) return false;
  let light = 0;
  let total = 0;
  const stepX = Math.max(1, Math.floor(image.width / 48));
  const stepY = Math.max(1, Math.floor(image.height / 48));
  for (let y = 0; y < image.height; y += stepY) {
    for (let x = 0; x < image.width; x += stepX) {
      const i = (y * image.width + x) * 4;
      total += 1;
      if (nearWhite(image.data[i], image.data[i + 1], image.data[i + 2])) light += 1;
    }
  }
  return total > 0 && light / total >= 0.42;
}

function putPixel(canvas, x, y, color, multiply) {
  if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height) return;
  const i = (y * canvas.width + x) * 4;
  if (multiply) {
    canvas.data[i] = Math.round((color[0] * canvas.data[i]) / 255);
    canvas.data[i + 1] = Math.round((color[1] * canvas.data[i + 1]) / 255);
    canvas.data[i + 2] = Math.round((color[2] * canvas.data[i + 2]) / 255);
  } else {
    canvas.data[i] = color[0];
    canvas.data[i + 1] = color[1];
    canvas.data[i + 2] = color[2];
  }
  canvas.data[i + 3] = 255;
}

function drawContain(canvas, image, x, y, w, h, pad, multiply) {
  if (!image || !image.width || !image.height) return;
  const inset = Math.max(0, pad || 0);
  const innerW = Math.max(1, w - inset * 2);
  const innerH = Math.max(1, h - inset * 2);
  const scale = Math.min(innerW / image.width, innerH / image.height);
  const dw = Math.max(1, Math.round(image.width * scale));
  const dh = Math.max(1, Math.round(image.height * scale));
  const dx = x + Math.round((w - dw) / 2);
  const dy = y + Math.round((h - dh) / 2);
  for (let py = 0; py < dh; py += 1) {
    for (let px = 0; px < dw; px += 1) {
      const color = sample(image, (px + 0.5) / scale, (py + 0.5) / scale);
      const cx = dx + px;
      const cy = dy + py;
      if (cx < x || cy < y || cx >= x + w || cy >= y + h) continue;
      putPixel(canvas, cx, cy, color, multiply);
    }
  }
}

function drawPhotoCover(canvas, image, x, y, w, h) {
  if (!image || !image.width || !image.height) return;
  const scale = Math.max(w / image.width, h / image.height);
  const sw = w / scale;
  const sh = h / scale;
  const sx = (image.width - sw) / 2;
  const sy = Math.max(0, Math.min(image.height - sh, (image.height - sh) * 0.24));
  for (let py = 0; py < h; py += 1) {
    for (let px = 0; px < w; px += 1) {
      const color = sample(image, sx + (px + 0.5) / scale, sy + (py + 0.5) / scale);
      putPixel(canvas, x + px, y + py, color, false);
    }
  }
}

function drawHairline(canvas, inset) {
  const x0 = inset;
  const y0 = inset;
  const x1 = canvas.width - inset - 1;
  const y1 = canvas.height - inset - 1;
  for (let x = x0; x <= x1; x += 1) {
    blend(canvas, x, y0, HAIR, HAIR[3]);
    blend(canvas, x, y1, HAIR, HAIR[3]);
  }
  for (let y = y0; y <= y1; y += 1) {
    blend(canvas, x0, y, HAIR, HAIR[3]);
    blend(canvas, x1, y, HAIR, HAIR[3]);
  }
}

function applyGrain(canvas) {
  for (let y = 0; y < canvas.height; y += 1) {
    for (let x = 0; x < canvas.width; x += 1) {
      const n = ((x * 374761393 + y * 668265263) >>> 0) % 17;
      if (n > 2) continue;
      const i = (y * canvas.width + x) * 4;
      canvas.data[i] = Math.max(0, canvas.data[i] - 6);
      canvas.data[i + 1] = Math.max(0, canvas.data[i + 1] - 6);
      canvas.data[i + 2] = Math.max(0, canvas.data[i + 2] - 5);
    }
  }
}

function paintCover(canvas, cover, x, y, w, h) {
  fillRect(canvas, x, y, w, h, MATTE);
  if (coverIsLettering(cover)) drawContain(canvas, cover, x, y, w, h, 22, true);
  else drawPhotoCover(canvas, cover, x + 20, y + 20, w - 40, h - 40);
}

function kickerText(model) {
  const parts = [];
  const category = String((model && model.category) || "").trim();
  const date = String((model && model.date) || "").trim();
  const minutes = Number(model && model.readTime);
  if (category) parts.push(category.toUpperCase());
  if (date) parts.push(date);
  if (minutes > 0) parts.push(minutes + " min read");
  return parts.join(" · ").toUpperCase();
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

function readMinutes(post) {
  const stored = Number(post && post.read_time_minutes);
  if (stored > 0) return stored;
  const text = String((post && (post.excerpt || post.summary || post.content)) || "").trim();
  if (!text) return 0;
  const words = text.match(/\S+/g);
  return Math.max(1, Math.round((words ? words.length : 0) / 220));
}

function creditLine(post) {
  const caption = String((post && post.cover_image_caption) || "").trim();
  const credit = String((post && post.cover_image_credit) || "").trim();
  if (caption && credit) return caption + " · " + credit.replace(/\s*·\s*/g, ", ");
  return credit || caption;
}

export async function decodeImage(bytes) {
  if (!bytes || bytes.length < 4) return null;
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (data[0] === 0xff && data[1] === 0xd8) {
    try {
      const decoded = decodeJpeg(data, { useTArray: true, formatAsRGBA: true, maxMemoryUsageInMB: 128 });
      return { width: decoded.width, height: decoded.height, data: decoded.data };
    } catch {
      return null;
    }
  }
  if (data[0] === 137 && data[1] === 80) return decodePng(data);
  return null;
}

export async function renderStoryCardPng(model, atlasBytes) {
  const atlas = await decodePng(atlasBytes);
  if (!atlas) throw new Error("Story card atlas missing");
  const canvas = { width: CARD_WIDTH, height: CARD_HEIGHT, data: new Uint8Array(CARD_WIDTH * CARD_HEIGHT * 4) };
  fillRect(canvas, 0, 0, CARD_WIDTH, CARD_HEIGHT, CREAM);
  applyGrain(canvas);
  drawHairline(canvas, 28);

  const cover = model && model.coverImage;
  const hasCover = Boolean(cover && cover.width && cover.height);
  const mast = fontOf("masthead");
  drawText(canvas, atlas, mast, "BLOOMLY", 56, 78, TEAL, 22 * 0.18);
  const stories = "STORIES";
  const storiesW = measureText(mast, stories, 22 * 0.18);
  drawText(canvas, atlas, mast, stories, CARD_WIDTH - 56 - storiesW, 78, MUTED, 22 * 0.18);
  blendHairline(canvas, 56, 94, CARD_WIDTH - 112);

  const url = String((model && model.path) || "").trim() || "bloomly.co.ke";
  drawText(canvas, atlas, fontOf("url"), url, 56, 574, TEAL, 14 * 0.04);

  if (hasCover) {
    paintCover(canvas, cover, 56, 116, 500, 424);
    drawCopy(canvas, atlas, model, 596, 548, centeredCopyY(model, 548, false, 124, 540), false);
  } else {
    drawCopy(canvas, atlas, model, 56, CARD_WIDTH - 112, centeredCopyY(model, CARD_WIDTH - 112, true, 124, 540), true);
  }
  return encodePng(CARD_WIDTH, CARD_HEIGHT, canvas.data);
}

function blendHairline(canvas, x, y, w) {
  for (let px = x; px < x + w; px += 1) blend(canvas, px, y, HAIR, HAIR[3]);
}

function copyAdvance(model, textW, largeTitle) {
  let height = 0;
  if (kickerText(model)) height += largeTitle ? 58 : 46;
  const title = String((model && model.title) || "").trim() || "A Bloomly story";
  const titleSize = largeTitle ? 64 : 52;
  const titleFont = fontOf(largeTitle ? "titleLarge" : "title");
  height += wrapText(titleFont, title, textW, 3, -titleSize * 0.02).length * Math.round(titleSize * 1.06);
  if (largeTitle) height += 30;
  const dek = String((model && model.excerpt) || "").trim();
  if (dek) height += 8 + wrapText(fontOf("dek"), dek, textW, 3).length * 30;
  if (String((model && model.author) || "").trim()) height += 34;
  if (String((model && model.imageCredit) || "").trim()) height += 22;
  return height;
}

function centeredCopyY(model, textW, largeTitle, bandTop, bandBottom) {
  const height = copyAdvance(model, textW, largeTitle);
  const ascent = kickerText(model) ? 12 : largeTitle ? 48 : 39;
  return Math.round(bandTop + ascent + Math.max(0, (bandBottom - bandTop - height) / 2));
}

function drawCopy(canvas, atlas, model, textX, textW, startY, largeTitle) {
  let y = startY;
  const kicker = kickerText(model);
  if (kicker) {
    drawText(canvas, atlas, fontOf("kicker"), kicker, textX, y, OCHRE, 14 * 0.16);
    y += largeTitle ? 58 : 46;
  }
  const title = String((model && model.title) || "").trim() || "A Bloomly story";
  const titleFont = fontOf(largeTitle ? "titleLarge" : "title");
  const titleSize = largeTitle ? 64 : 52;
  const titleLines = wrapText(titleFont, title, textW, 3, -titleSize * 0.02);
  titleLines.forEach((line) => {
    drawText(canvas, atlas, titleFont, line, textX, y, INK, -titleSize * 0.02);
    y += Math.round(titleSize * 1.06);
  });
  if (largeTitle) {
    fillRect(canvas, textX, y - 18, 72, 1, OCHRE);
    y += 12;
  }
  const dek = String((model && model.excerpt) || "").trim();
  if (dek) {
    y += 8;
    wrapText(fontOf("dek"), dek, textW, 3).forEach((line) => {
      drawText(canvas, atlas, fontOf("dek"), line, textX, y, MUTED);
      y += 30;
    });
  }
  const author = String((model && model.author) || "").trim();
  if (author) {
    y += 10;
    drawText(canvas, atlas, fontOf("byline"), "By " + author, textX, y, INK);
    y += 24;
  }
  const credit = String((model && model.imageCredit) || "").trim();
  if (credit) drawText(canvas, atlas, fontOf("credit"), credit, textX, y, MUTED);
}

export async function renderPortraitCardPng(model, atlasBytes) {
  const atlas = await decodePng(atlasBytes);
  if (!atlas) throw new Error("Story card atlas missing");
  const canvas = {
    width: PORTRAIT_WIDTH,
    height: PORTRAIT_HEIGHT,
    data: new Uint8Array(PORTRAIT_WIDTH * PORTRAIT_HEIGHT * 4),
  };
  fillRect(canvas, 0, 0, PORTRAIT_WIDTH, PORTRAIT_HEIGHT, CREAM);
  applyGrain(canvas);
  drawHairline(canvas, 32);

  drawText(canvas, atlas, fontOf("masthead"), "BLOOMLY", 64, 92, TEAL, 22 * 0.18);
  const kicker = kickerText(model);
  if (kicker) {
    const kickerW = measureText(fontOf("portraitKicker"), kicker, 15 * 0.16);
    drawText(canvas, atlas, fontOf("portraitKicker"), kicker, PORTRAIT_WIDTH - 64 - kickerW, 92, OCHRE, 15 * 0.16);
  }
  blendHairline(canvas, 64, 112, PORTRAIT_WIDTH - 128);

  const cover = model && model.coverImage;
  const hasCover = Boolean(cover && cover.width && cover.height);
  let y = 148;
  if (hasCover) {
    paintCover(canvas, cover, 64, 148, PORTRAIT_WIDTH - 128, 430);
    y = 620;
  } else {
    y = 180;
  }

  const title = String((model && model.title) || "").trim() || "A Bloomly story";
  wrapText(fontOf("title"), title, PORTRAIT_WIDTH - 128, 3, -52 * 0.02).forEach((line) => {
    drawText(canvas, atlas, fontOf("title"), line, 64, y, INK, -52 * 0.02);
    y += 56;
  });
  const quote = String((model && model.excerpt) || "").trim();
  if (quote) {
    y += 12;
    wrapText(fontOf("quote"), quote, PORTRAIT_WIDTH - 128, 5).forEach((line) => {
      drawText(canvas, atlas, fontOf("quote"), line, 64, y, INK);
      y += 48;
    });
  }

  const author = String((model && model.author) || "").trim();
  if (author) drawText(canvas, atlas, fontOf("portraitByline"), "By " + author, 64, 1228, INK);
  const credit = String((model && model.imageCredit) || "").trim();
  if (credit) drawText(canvas, atlas, fontOf("credit"), credit, 64, 1256, MUTED);
  const path = String((model && model.path) || "").trim() || "bloomly.co.ke";
  drawText(canvas, atlas, fontOf("portraitUrl"), path, 64, 1290, TEAL, 16 * 0.04);
  return encodePng(PORTRAIT_WIDTH, PORTRAIT_HEIGHT, canvas.data);
}

function isAnonymous(post) {
  if (post && post.author_anonymous === true) return true;
  const tags = Array.isArray(post && post.tags) ? post.tags : [];
  if (tags.indexOf("anonymous") !== -1) return true;
  return /^anonymous$/i.test(String((post && post.author) || "").trim());
}

function cardAuthor(post) {
  if (isAnonymous(post)) return "Anonymous";
  return String((post && post.author) || "")
    .trim()
    .replace(/\s+/g, " ");
}

function cardCategory(post) {
  const raw = String((post && (post.category || post.category_slug)) || "").trim();
  if (!raw) return "";
  return categoryFor(post).label;
}

const DISPLAY_COVERS = {
  "not-lonely-just-learning": "/public/covers/not-lonely-just-learning.jpg",
  circles: "/public/covers/circles.jpg",
  "circles-": "/public/covers/circles.jpg",
  "vive-tu-vida": "/public/covers/vive-tu-vida.jpg",
  "the-beauty-of-imperfection": "/public/covers/the-beauty-of-imperfection.jpg",
  "built-different-and-proud-of-it": "/public/covers/built-different-and-proud-of-it.jpg",
  "when-effort-turned-into-exhaustion": "/public/covers/when-effort-turned-into-exhaustion.jpg",
  "its-okay-to-reflect": "/public/covers/its-okay-to-reflect.jpg",
  "is-it-really-the-phone-or-is-it-something-deeper": "/public/covers/is-it-really-the-phone-or-is-it-something-deeper.jpg",
  "i-dont-know-anymore": "/public/covers/i-dont-know-anymore.jpg",
  "do-you-still-feel-too-attached": "/public/covers/do-you-still-feel-too-attached.jpg",
  "feel-like-giving-up-you-arent-alone": "/public/covers/feel-like-giving-up-you-arent-alone.jpg",
  "new-year-new-me": "/public/covers/new-year-new-me.jpg",
  "deep-waters": "/public/covers/deep-waters.jpg",
};

function coverUrl(value, origin) {
  const url = String(value || "").trim();
  if (/^https?:\/\//i.test(url)) return url;
  if (url.startsWith("/") && !url.startsWith("//")) return new URL(url, origin).href;
  return "";
}

function displayCoverPath(slug) {
  const clean = String(slug || "").trim().toLowerCase();
  return DISPLAY_COVERS[clean] || DISPLAY_COVERS[clean.replace(/-+$/, "")] || "";
}

async function fetchBytes(url) {
  if (!url) return null;
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const length = Number(response.headers.get("content-length") || 0);
    if (length > 12_000_000) return null;
    return new Uint8Array(await response.arrayBuffer());
  } catch {
    return null;
  }
}

const CARD_SELECT =
  "title,slug,excerpt,summary,category,category_slug,author,author_anonymous,tags,cover_image_url,cover_image_caption,cover_image_credit,status,published,published_at,created_at,read_time_minutes";

async function fetchPublishedStory(slug) {
  const clean = cleanSlug(slug);
  if (!clean) return null;
  const slugs = clean.endsWith("-") ? [clean] : [clean, clean + "-"];
  const query = new URL(SUPABASE_URL + "/rest/v1/posts");
  query.searchParams.set("select", CARD_SELECT);
  query.searchParams.set("slug", "in.(" + slugs.join(",") + ")");
  query.searchParams.set("status", "eq.published");
  try {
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
  } catch {
    return null;
  }
}

function textBetween(html, pattern) {
  const match = String(html || "").match(pattern);
  return match ? match[1].replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim() : "";
}

function modelFromBlogHtml(html, slug, kind) {
  const title =
    textBetween(html, /<h1[^>]*id="articleTitle"[^>]*>([\s\S]*?)<\/h1>/i) ||
    textBetween(html, /property="og:title" content="([^"]+)"/i).replace(/\s+-\s+Bloomly Blog$/, "");
  const author = textBetween(html, /id="articleAuthorName"[^>]*>([\s\S]*?)<\/span>/i);
  const category = textBetween(html, /id="articleMeta"[\s\S]*?<span>[^<]*<\/span>\s*<span>•<\/span>\s*<span>([^<]*)<\/span>/i);
  const cover = textBetween(html, /story-hero-photo[\s\S]*?<img[^>]+src="([^"]+)"/i);
  const excerpt = textBetween(html, /property="og:description" content="([^"]+)"/i);
  return {
    title: title || "A Bloomly story",
    author: /^bloomly team$/i.test(author) ? author : author,
    category,
    excerpt,
    date: "",
    readTime: 0,
    imageCredit: "",
    path: cardPathLabel(kind, slug),
    cover,
  };
}

async function loadBlogHtml(slug, request, loadAsset) {
  const paths = ["/blog/" + slug + "/index.html", "/blog/" + slug + "/", "/blog/" + slug];
  for (const pathname of paths) {
    try {
      const bytes = await loadAsset(pathname, request);
      if (bytes && bytes.length) return new TextDecoder().decode(bytes);
    } catch {
      /* try the next static path */
    }
  }
  return "";
}

function modelFromPost(post, folder, slug) {
  return {
    title: String(post.title || "").trim() || "A Bloomly story",
    author: cardAuthor(post),
    category: cardCategory(post),
    excerpt: String(post.excerpt || post.summary || "").trim(),
    date: formatWhen(post.published_at || post.created_at),
    readTime: readMinutes(post),
    imageCredit: creditLine(post),
    path: cardPathLabel(folder, slug),
    cover: "",
    coverUrl: post.cover_image_url,
  };
}

export async function storyCardResponse(request, kind, loadAsset) {
  const url = new URL(request.url);
  const parts = url.pathname.split("/").filter(Boolean);
  const slug = cleanSlug(decodeURIComponent(parts[2] || ""));
  const folder = kind === "blog" ? "blog" : "story";
  const portrait = url.searchParams.get("format") === "portrait";
  if (!slug) return new Response("Not found", { status: 404 });

  let model = {
    title: "A Bloomly story",
    author: "",
    category: "",
    excerpt: "",
    date: "",
    readTime: 0,
    imageCredit: "",
    path: cardPathLabel(folder, slug),
    cover: "",
  };

  const post = await fetchPublishedStory(slug);
  if (post) {
    model = modelFromPost(post, folder, slug);
    model.cover = coverUrl(post.cover_image_url, url.origin);
  } else if (folder === "blog") {
    const html = await loadBlogHtml(slug, request, loadAsset);
    if (html) {
      const parsed = modelFromBlogHtml(html, slug, folder);
      parsed.cover = coverUrl(parsed.cover, url.origin);
      model = parsed;
    }
  }

  try {
    const atlasBytes = await loadAsset("/public/og/story-card-atlas.png", request);
    let coverBytes = null;
    const localCover = displayCoverPath(slug);
    if (localCover) {
      try {
        coverBytes = await loadAsset(localCover, request);
      } catch {
        coverBytes = null;
      }
    }
    if (!coverBytes && model.cover) coverBytes = await fetchBytes(model.cover);
    const coverImage = coverBytes ? await decodeImage(coverBytes) : null;
    const payload = {
      title: model.title,
      author: model.author,
      category: model.category,
      excerpt: model.excerpt,
      date: model.date,
      readTime: model.readTime,
      imageCredit: model.imageCredit,
      path: model.path,
      coverImage,
    };
    const png = portrait ? await renderPortraitCardPng(payload, atlasBytes) : await renderStoryCardPng(payload, atlasBytes);
    return new Response(png, {
      status: 200,
      headers: {
        "content-type": "image/png",
        "cache-control": "public, max-age=3600",
      },
    });
  } catch {
    return new Response("Card unavailable", { status: 503 });
  }
}

export async function pagesAssetLoader(context) {
  return async function loadAsset(pathname, request) {
    const assetUrl = new URL(pathname, request.url);
    const upstream =
      context.env && context.env.ASSETS
        ? await context.env.ASSETS.fetch(new Request(assetUrl))
        : await fetch(assetUrl);
    if (!upstream.ok) throw new Error("Missing asset " + pathname);
    return new Uint8Array(await upstream.arrayBuffer());
  };
}
