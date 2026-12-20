/**
 * Shared Bloomly email layout. Email-safe tables and inline styles only.
 * Imported by Edge Functions. No network calls.
 */

const CREAM = "#FAF8F5";
const STORY_PAGE = "#FBFBF8";
const WHITE = "#FFFFFF";
const BORDER = "#E8E4DC";
const FOREST = "#1C4E41";
const TEAL = "#0F766E";
const INK = "#1C1917";
const MUTED = "#6F6A62";
const FONT_BODY = "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
const FONT_HEAD = "Georgia, 'Times New Roman', serif";
const LOGO_URL = "https://bloomly.co.ke/public/images/bloomly-logo-wordmark.png";
const CLAY_BG = "#FEF3C7";
const CLAY_INK = "#B45309";

export const STORIES_URL = "https://bloomly.co.ke/blog/";
export const SHARE_URL = "https://bloomly.co.ke/share/";
export const CRISIS_URL = "https://www.one2onekenya.org/help/call";
export const SUPABASE_PROJECT_URL = "https://xmhyjttyarskimsxcfhl.supabase.co";

// Public anon key already shipped in the browser client. The unsubscribe link
// includes it so the Supabase gateway accepts a click from a mailbox.
export const PUBLIC_SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhtaHlqdHR5YXJza2ltc3hjZmhsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjkzNDA0MjMsImV4cCI6MjA4NDkxNjQyM30.FlKaDDdR7FebbrrYQ8yNfelpQAeO4KZfGeSZEMoRMW4";

export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function safeHttpUrl(value) {
  const raw = String(value || "").trim();
  if (!/^https?:\/\//i.test(raw)) return "";
  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    return url.href;
  } catch {
    return "";
  }
}

export function greetingName(name, email) {
  const value = String(name || "").replace(/\s+/g, " ").trim();
  if (!value || value.includes("@") || value.length > 80) return "Friend";
  const local = String(email || "").split("@")[0].trim().toLowerCase();
  if (local && value.toLowerCase() === local) return "Friend";
  return value;
}

export function firstName(name, email) {
  const who = greetingName(name, email);
  if (who === "Friend") return "Friend";
  const first = who.split(" ")[0];
  return first || "Friend";
}

export function storyPageUrl(story) {
  const slug = String((story && story.slug) || "").trim();
  if (slug) return `https://bloomly.co.ke/blog/${encodeURIComponent(slug)}/`;
  return safeHttpUrl(story && story.url);
}

export function storyReaderUrl(story) {
  const slug = String((story && story.slug) || "").trim();
  if (!slug) return "";
  return `https://bloomly.co.ke/story/${encodeURIComponent(slug)}`;
}

function storyTags(story) {
  return Array.isArray(story && story.tags) ? story.tags : [];
}

function storyIsAnonymous(story) {
  if (story && story.author_anonymous === true) return true;
  if (storyTags(story).indexOf("anonymous") !== -1) return true;
  return /^anonymous$/i.test(String((story && story.author) || "").trim());
}

export function storyAuthorName(story) {
  if (storyIsAnonymous(story)) return "Anonymous";
  const name = String((story && story.author) || "").trim();
  return name || "Manuel Muhunami";
}

export function storyExcerpt(value) {
  const clean = String(value || "").replace(/\s+/g, " ").trim();
  if (!clean) {
    return "A new story is on Bloomly. Read it when you have a quiet moment.";
  }
  const parts = clean.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [clean];
  const sentences = parts.map((part) => part.trim()).filter(Boolean);
  if (!sentences.length) {
    return "A new story is on Bloomly. Read it when you have a quiet moment.";
  }
  return sentences.slice(0, 3).join(" ");
}

export function coverCaptionLine(caption, credit) {
  const cap = String(caption || "").trim();
  const cred = String(credit || "").trim().replace(/\s*·\s*/g, ", ");
  if (!cap || !cred) return "";
  return `${cap} · ${cred}`;
}

export function unsubscribeLink(token, supabaseUrl) {
  const root = String(supabaseUrl || SUPABASE_PROJECT_URL).replace(/\/$/, "");
  const base = root.endsWith("/functions/v1") ? root : `${root}/functions/v1`;
  const url = new URL(`${base}/unsubscribe-newsletter`);
  url.searchParams.set("token", String(token || "").trim());
  url.searchParams.set("apikey", PUBLIC_SUPABASE_ANON_KEY);
  return url.href;
}

function brandHeader() {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 22px;">
    <tr>
      <td style="padding:4px 0 16px;border-bottom:3px solid ${TEAL};">
        <img src="${LOGO_URL}" alt="Bloomly" width="156" height="52" style="display:block;width:156px;height:auto;border:0;outline:none;text-decoration:none;">
        <p style="margin:12px 0 0;font-family:${FONT_BODY};font-size:11px;line-height:1.4;letter-spacing:0.12em;text-transform:uppercase;color:${MUTED};">Stories for young people in Kenya</p>
      </td>
    </tr>
  </table>`;
}

function button(href, label, color) {
  const url = safeHttpUrl(href);
  const bg = color || FOREST;
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0">
    <tr>
      <td align="center" bgcolor="${bg}" style="border-radius:999px;background:${bg};">
        <a href="${escapeHtml(url)}" style="display:inline-block;padding:14px 28px;font-family:${FONT_BODY};font-size:16px;line-height:1.2;font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:999px;">${escapeHtml(label)}</a>
      </td>
    </tr>
  </table>`;
}

function renderLayout({ preheader, cardHtml, footerHtml, pageColor }) {
  const page = pageColor || CREAM;
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="x-ua-compatible" content="ie=edge">
  <meta name="x-apple-disable-message-reformatting">
  <title>Bloomly</title>
</head>
<body style="margin:0;padding:0;background:${page};">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:${page};">${escapeHtml(preheader || "")}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${page}" style="background:${page};">
    <tr>
      <td align="center" style="padding:32px 16px;">
        <table role="presentation" width="580" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:580px;background:${WHITE};border:1px solid ${BORDER};border-radius:16px;">
          <tr>
            <td style="padding:32px 28px 28px;font-family:${FONT_BODY};font-size:16px;line-height:1.6;color:${INK};">
              ${cardHtml}
            </td>
          </tr>
        </table>
        <table role="presentation" width="580" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:580px;">
          <tr>
            <td style="padding:18px 8px 0;font-family:${FONT_BODY};font-size:12px;line-height:1.6;color:${MUTED};text-align:center;">
              ${footerHtml}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function crisisFooter() {
  return `<p style="margin:0 0 8px;">Your email stays with Bloomly. We use it for your account, and we don&#39;t sell it or use it to pressure you.</p>
<p style="margin:0;">Bloomly is not an emergency service. If you are in crisis in Kenya, call <a href="tel:1190" style="color:${MUTED};text-decoration:underline;">1190</a> or visit <a href="${CRISIS_URL}" style="color:${MUTED};text-decoration:underline;">One2One Kenya</a>.</p>`;
}

export function buildWelcomeEmail({ name, email } = {}) {
  const who = greetingName(name, email);
  const cardHtml = `${brandHeader()}
<p style="margin:0 0 8px;font-family:${FONT_BODY};font-size:12px;line-height:1.4;letter-spacing:0.08em;text-transform:uppercase;color:${TEAL};">You&#39;re registered</p>
<h1 style="margin:0 0 12px;font-family:${FONT_HEAD};font-size:28px;line-height:1.3;font-weight:normal;color:${INK};">Hi ${escapeHtml(who)},</h1>
<p style="margin:0 0 16px;font-family:${FONT_HEAD};font-size:20px;line-height:1.45;color:${INK};">Welcome to Bloomly, a place to grow without performing.</p>
<p style="margin:0 0 16px;">You&#39;ll find honest reflections, study and life guides, and a calm space for young people in Kenya, with no algorithms or pressure.</p>
<p style="margin:0 0 24px;">When a new story is published, you&#39;ll get a note here.</p>
${button(STORIES_URL, "Explore Stories", TEAL)}
<p style="margin:16px 0 0;font-size:15px;line-height:1.5;">
  <a href="${SHARE_URL}" style="color:${TEAL};text-decoration:underline;">Share a story</a>
</p>
<p style="margin:28px 0 0;font-family:${FONT_HEAD};font-size:16px;line-height:1.5;color:${INK};">With warmth, Bloomly</p>`;
  const text = [
    `Hi ${who},`,
    "",
    "Welcome to Bloomly, a place to grow without performing.",
    "",
    "You'll find honest reflections, study and life guides, and a calm space for young people in Kenya, with no algorithms or pressure.",
    "",
    "When a new story is published, you'll get a note here.",
    "",
    `Explore Stories: ${STORIES_URL}`,
    `Share a story: ${SHARE_URL}`,
    "",
    "With warmth, Bloomly",
    "",
    "Your email stays with Bloomly. We use it for your account, and we don't sell it or use it to pressure you.",
    "",
    `Bloomly is not an emergency service. If you are in crisis in Kenya, call 1190 or visit One2One Kenya: ${CRISIS_URL}`,
  ].join("\n");

  return {
    subject: "Welcome to Bloomly",
    html: renderLayout({
      preheader: "A place to grow without performing.",
      cardHtml,
      footerHtml: crisisFooter(),
      pageColor: STORY_PAGE,
    }),
    text,
  };
}

export function buildNewStoryEmail(story) {
  const title = String((story && story.title) || "A new story").trim() || "A new story";
  const pageUrl = storyReaderUrl(story) || storyPageUrl(story);
  if (!pageUrl) {
    throw new Error("New story email needs a story slug or https URL.");
  }
  const unsubscribeUrl = safeHttpUrl(story && (story.unsubscribeUrl || story.unsubscribe_url));
  if (!unsubscribeUrl || unsubscribeUrl.includes("#")) {
    throw new Error("New story email needs a real https unsubscribe URL.");
  }
  const who = firstName(
    story && (story.name || story.firstName || story.first_name),
    story && story.email,
  );
  const excerpt = storyExcerpt((story && (story.excerpt || story.summary)) || "");
  const captionLine = coverCaptionLine(
    story && (story.caption || story.cover_image_caption),
    story && (story.credit || story.cover_image_credit),
  );
  const image = safeHttpUrl(story && (story.coverImageUrl || story.cover_image_url));
  const alt = String(
    (story && (story.coverAlt || story.caption || story.cover_image_caption)) || title,
  ).trim() || title;
  const authorName = storyAuthorName(story);
  const category = String((story && story.category) || "").trim();
  const minutes = Number(story && (story.readingMinutes || story.read_time_minutes));
  const showMinutes = Number.isFinite(minutes) && minutes >= 1;

  const imageHtml = image
    ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(alt)}" width="100%" style="display:block;width:100%;max-width:580px;height:auto;border:0;border-radius:12px;" />`
    : "";
  const captionHtml = captionLine
    ? `<p style="margin:8px 0 0;font-size:13px;line-height:1.5;color:${MUTED};">${escapeHtml(captionLine)}</p>`
    : "";
  const pill = category
    ? `<span style="display:inline-block;padding:4px 10px;border-radius:999px;background:${CLAY_BG};font-family:${FONT_BODY};font-size:12px;line-height:1.4;font-weight:600;color:${CLAY_INK};">${escapeHtml(category)}</span>`
    : "";
  const time = showMinutes
    ? `<span style="display:inline-block;padding-left:${category ? "8px" : "0"};font-family:${FONT_BODY};font-size:13px;line-height:1.4;color:${MUTED};">${Math.round(minutes)} min read</span>`
    : "";
  const meta = pill || time
    ? `<p style="margin:18px 0 0;">${pill}${time}</p>`
    : "";

  const cardHtml = `${brandHeader()}
<p style="margin:0 0 16px;">Hi ${escapeHtml(who)},</p>
<p style="margin:0 0 16px;font-family:${FONT_BODY};font-size:12px;line-height:1.4;letter-spacing:0.08em;text-transform:uppercase;color:${MUTED};">New Story on Bloomly</p>
${imageHtml}
${captionHtml}
${meta}
<h1 style="margin:14px 0 12px;font-family:${FONT_HEAD};font-size:28px;line-height:1.3;font-weight:normal;color:${INK};">${escapeHtml(title)}</h1>
<p style="margin:0 0 16px;font-family:${FONT_BODY};font-size:15px;line-height:1.6;color:${MUTED};">${escapeHtml(authorName)}</p>
<p style="margin:0 0 24px;">${escapeHtml(excerpt)}</p>
${button(pageUrl, "Read the full story", TEAL)}`;

  const footerHtml = `<p style="margin:0 0 8px;">With warmth, Bloomly</p>
<p style="margin:0 0 8px;"><a href="${escapeHtml(unsubscribeUrl)}" style="color:${MUTED};text-decoration:underline;">Unsubscribe</a></p>
${crisisFooter()}`;

  const text = [
    "Bloomly",
    `Hi ${who},`,
    "New Story on Bloomly",
    "",
    image ? `Cover: ${image}` : "",
    captionLine,
    [category, showMinutes ? `${Math.round(minutes)} min read` : ""].filter(Boolean).join(" · "),
    "",
    title,
    authorName,
    "",
    excerpt,
    "",
    `Read the full story: ${pageUrl}`,
    "",
    "With warmth, Bloomly",
    `Unsubscribe: ${unsubscribeUrl}`,
    "",
    "Bloomly is not an emergency service. If you are in crisis in Kenya, call 1190 or visit One2One Kenya: " + CRISIS_URL,
  ].filter((line) => line !== "").join("\n");

  return {
    subject: `New story on Bloomly: ${title}`,
    html: renderLayout({
      preheader: excerpt,
      cardHtml,
      footerHtml,
      pageColor: STORY_PAGE,
    }),
    text,
  };
}
