export const STUDIO_COVERS = [
  { id: "clay", label: "Clay", css: "linear-gradient(145deg, #F6E4DC 0%, #E7F3F1 100%)" },
  { id: "sage", label: "Sage", css: "linear-gradient(145deg, #E7F3F1 0%, #F6EFE6 100%)" },
  { id: "linen", label: "Linen", css: "linear-gradient(160deg, #EFE7D6 0%, #DCEAE6 100%)" },
  { id: "sand", label: "Sand", css: "linear-gradient(145deg, #F8EDE3 0%, #E4EFEA 100%)" },
  { id: "moss", label: "Moss", css: "linear-gradient(145deg, #E8F0E6 0%, #F7E6C8 100%)" },
] as const;

export const STUDIO_CATEGORIES = [
  { slug: "reflections", label: "Reflections" },
  { slug: "school-study", label: "School & Study" },
  { slug: "poetry", label: "Poetry" },
  { slug: "guides", label: "Guides" },
] as const;

export type StudioCoverId = (typeof STUDIO_COVERS)[number]["id"];
export type StudioCategorySlug = (typeof STUDIO_CATEGORIES)[number]["slug"];

export const POST_COLUMNS =
  "id, title, slug, excerpt, summary, content, status, published, category, category_slug, author, tags, read_time_minutes, url, created_at, updated_at, published_at";

export const POST_COLUMNS_STUDIO = `${POST_COLUMNS}, featured, cover_theme, author_anonymous`;

export function studioWordCount(text: string | null | undefined) {
  const match = (text || "").trim().match(/\S+/g);
  return match ? match.length : 0;
}

export function studioReadingMinutes(text: string | null | undefined) {
  return Math.max(1, Math.round(studioWordCount(text) / 220));
}

export function studioSlugify(input: string) {
  return input
    .toLowerCase()
    .trim()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function studioTags(tags: string[] | null | undefined) {
  return Array.isArray(tags) ? tags.filter(Boolean) : [];
}

export function studioIsFeatured(post: { featured?: boolean | null; tags?: string[] | null }) {
  return post.featured === true || studioTags(post.tags).includes("featured");
}

export function studioIsAnonymous(post: { author_anonymous?: boolean | null; author?: string | null; tags?: string[] | null }) {
  if (post.author_anonymous) return true;
  if (studioTags(post.tags).includes("anonymous")) return true;
  return /^anonymous$/i.test((post.author || "").trim());
}

export function studioCoverId(post: { cover_theme?: string | null; tags?: string[] | null }): StudioCoverId {
  if (post.cover_theme && STUDIO_COVERS.some((cover) => cover.id === post.cover_theme)) {
    return post.cover_theme as StudioCoverId;
  }
  const tagged = studioTags(post.tags).find((tag) => tag.startsWith("cover:"));
  const id = tagged?.slice(6);
  if (id && STUDIO_COVERS.some((cover) => cover.id === id)) return id as StudioCoverId;
  return "clay";
}

export function studioCoverCss(post: { cover_theme?: string | null; tags?: string[] | null }) {
  return STUDIO_COVERS.find((cover) => cover.id === studioCoverId(post))?.css || STUDIO_COVERS[0].css;
}

export function studioCategory(post: { category?: string | null; category_slug?: string | null }) {
  const slug = (post.category_slug || post.category || "")
    .trim()
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  const normalized = slug === "school-and-study" || slug === "tips" ? (slug === "tips" ? "guides" : "school-study") : slug;
  return (
    STUDIO_CATEGORIES.find(
      (category) => category.slug === normalized || category.label.toLowerCase() === (post.category || "").trim().toLowerCase()
    ) || STUDIO_CATEGORIES[0]
  );
}

export function studioAuthor(post: { author_anonymous?: boolean | null; author?: string | null; tags?: string[] | null }) {
  if (studioIsAnonymous(post)) return "Anonymous";
  return (post.author || "").trim() || "Manuel Muhunami";
}

export function studioHref(post: { url?: string | null; slug?: string | null }) {
  const url = post.url || "";
  if (url.startsWith("/blog/")) return url.endsWith("/") ? url : `${url}/`;
  return `/story/?slug=${encodeURIComponent(post.slug || "")}`;
}

export function studioWithTags(
  existing: string[] | null | undefined,
  options: { featured?: boolean; cover?: string; anonymous?: boolean; submissionId?: string | null }
) {
  const next = studioTags(existing).filter(
    (tag) => tag !== "featured" && tag !== "anonymous" && !tag.startsWith("cover:") && !tag.startsWith("submission:")
  );
  if (options.featured) next.push("featured");
  if (options.cover) next.push(`cover:${options.cover}`);
  if (options.anonymous) next.push("anonymous");
  if (options.submissionId) next.push(`submission:${options.submissionId}`);
  return next;
}

export function studioPlainExcerpt(body: string | null | undefined) {
  const plain = (body || "")
    .replace(/^#{1,6}\s+(.+)$/gm, "$1. ")
    .replace(/^>\s?/gm, "")
    .replace(/^[-*]\s+/gm, "")
    .replace(/[*_]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (plain.length <= 180) return plain;
  return `${plain.slice(0, 177).trim()}…`;
}

export function studioWhen(iso: string | null | undefined) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-KE", {
    timeZone: "Africa/Nairobi",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function inlineMarkdown(escaped: string) {
  return escaped
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[\s(])\*([^*]+)\*(?=$|[\s).,;:!?])/g, "$1<em>$2</em>");
}

export function studioRenderMarkdown(src: string | null | undefined) {
  return (src || "")
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((block) => {
      const lines = block
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
      if (!lines.length) return "";
      if (lines.every((line) => line.startsWith("### "))) {
        return lines.map((line) => `<h3>${inlineMarkdown(escapeHtml(line.slice(4)))}</h3>`).join("");
      }
      if (lines.every((line) => line.startsWith("## "))) {
        return lines.map((line) => `<h2>${inlineMarkdown(escapeHtml(line.slice(3)))}</h2>`).join("");
      }
      if (lines.every((line) => line.startsWith("> ") || line === ">")) {
        const quote = lines.map((line) => inlineMarkdown(escapeHtml(line.replace(/^>\s?/, "")))).join("<br>");
        return `<blockquote><p>${quote}</p></blockquote>`;
      }
      if (lines.every((line) => line.startsWith("- "))) {
        return `<ul>${lines.map((line) => `<li>${inlineMarkdown(escapeHtml(line.slice(2)))}</li>`).join("")}</ul>`;
      }
      return `<p>${lines.map((line) => inlineMarkdown(escapeHtml(line))).join("<br>")}</p>`;
    })
    .join("");
}
