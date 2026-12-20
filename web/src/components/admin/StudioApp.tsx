"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { BlogComment, StorySubmission } from "@/lib/types";
import {
  STUDIO_CATEGORIES,
  STUDIO_PHOTOS,
  studioAuthor,
  studioCategory,
  studioCoverId,
  studioHref,
  studioIsAnonymous,
  studioIsFeatured,
  studioFallbackSrc,
  studioPhotoSrc,
  studioPlainExcerpt,
  studioPostSelect,
  studioReadingMinutes,
  studioRenderMarkdown,
  studioSlugify,
  studioTags,
  studioWhen,
  studioWithTags,
  studioWordCount,
  type StudioCategorySlug,
  type StudioCoverId,
} from "@/lib/studio";

type StudioPost = {
  id: number;
  title: string;
  slug: string;
  excerpt: string | null;
  summary?: string | null;
  content: string | null;
  status: string | null;
  published: boolean | null;
  category: string | null;
  category_slug: string | null;
  author: string | null;
  tags: string[] | null;
  read_time_minutes: number | null;
  url: string | null;
  created_at?: string;
  updated_at?: string | null;
  published_at: string | null;
  featured?: boolean | null;
  cover_theme?: string | null;
  author_anonymous?: boolean | null;
  cover_image_url?: string | null;
  cover_image_caption?: string | null;
  cover_image_credit?: string | null;
  notified_at?: string | null;
};

type Tab = "submissions" | "stories" | "comments";

type StoryForm = {
  id: number | null;
  submissionId: string | null;
  title: string;
  excerpt: string;
  content: string;
  status: "draft" | "published";
  featured: boolean;
  category: StudioCategorySlug;
  author: string;
  anonymous: boolean;
  cover: StudioCoverId;
  coverUrl: string;
  caption: string;
  credit: string;
  tags: string[];
  url: string;
  slug: string;
  publishedAt: string | null;
  email: string;
  notifyReaders: boolean;
  notifiedAt: string | null;
};

function blankForm(author = ""): StoryForm {
  return {
    id: null,
    submissionId: null,
    title: "",
    excerpt: "",
    content: "",
    status: "draft",
    featured: false,
    category: "reflections",
    author,
    anonymous: false,
    cover: "clay",
    coverUrl: "",
    caption: "",
    credit: "",
    tags: [],
    url: "",
    slug: "",
    publishedAt: null,
    email: "",
    notifyReaders: true,
    notifiedAt: null,
  };
}

function defaultNotify(post?: { notified_at?: string | null; status?: string | null; published?: boolean | null } | null) {
  if (!post || post.notified_at) return false;
  if (post.status === "published" || post.published === true) return false;
  return true;
}

function fromPost(post: StudioPost, submissionId?: string | null): StoryForm {
  return {
    id: post.id,
    submissionId: submissionId || studioTags(post.tags).find((tag) => tag.startsWith("submission:"))?.slice("submission:".length) || null,
    title: post.title || "",
    excerpt: post.excerpt || post.summary || "",
    content: post.content || "",
    status: post.status === "published" ? "published" : "draft",
    featured: studioIsFeatured(post),
    category: studioCategory(post).slug,
    author: studioIsAnonymous(post) ? "Anonymous" : post.author || "",
    anonymous: studioIsAnonymous(post),
    cover: studioCoverId(post),
    coverUrl: post.cover_image_url || "",
    caption: post.cover_image_caption || "",
    credit: post.cover_image_credit || "",
    tags: studioTags(post.tags),
    url: post.url || "",
    slug: post.slug || "",
    publishedAt: post.published_at,
    email: "",
    notifyReaders: defaultNotify(post),
    notifiedAt: post.notified_at || null,
  };
}

function Leaf() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M5 19c7.2-.8 13-6.6 14-14C12.2 5.2 6.4 10.6 5 19z" />
      <path d="M9 16.2c2-2.2 4.2-4 7.2-5.4" fill="none" stroke="#FAF9F6" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

async function writePost(
  supabase: ReturnType<typeof createClient>,
  payload: Record<string, unknown>,
  id: number | null,
  columns: boolean
) {
  const body = { ...payload };
  if (!columns) {
    delete body.featured;
    delete body.cover_theme;
    delete body.author_anonymous;
  }
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const query = id
      ? supabase.from("posts").update(body).eq("id", id).select("id").single()
      : supabase.from("posts").insert(body).select("id").single();
    const { data, error } = await query;
    if (!error) return data as { id: number };
    const missing = /Could not find the '(\w+)' column/.exec(error.message) || /column "(\w+)" of relation/.exec(error.message);
    if (!missing || !(missing[1] in body)) throw error;
    delete body[missing[1]];
  }
  throw new Error("Could not save the story.");
}

export function StudioApp({ mode }: { mode: "desk" | "editor" }) {
  const router = useRouter();
  const params = useSearchParams();
  const supabase = useMemo(() => createClient(), []);
  const [tab, setTab] = useState<Tab>("submissions");
  const [posts, setPosts] = useState<StudioPost[]>([]);
  const [submissions, setSubmissions] = useState<StorySubmission[]>([]);
  const [comments, setComments] = useState<BlogComment[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");
  const [columns, setColumns] = useState(false);
  const [captionColumn, setCaptionColumn] = useState(false);
  const [creditColumn, setCreditColumn] = useState(false);
  const [coverDrag, setCoverDrag] = useState(false);
  const insertAt = useRef({ start: 0, end: 0 });
  const coverFileRef = useRef<HTMLInputElement>(null);
  const inlineFileRef = useRef<HTMLInputElement>(null);
  const [profileName, setProfileName] = useState("Bloomly");
  const [form, setForm] = useState<StoryForm>(blankForm());
  const [dialog, setDialog] = useState<{ kind: "delete" | "reject"; id: number | string; title: string; staticPage?: boolean } | null>(null);
  const [ready, setReady] = useState(false);
  const coverPreview = form.coverUrl || studioFallbackSrc(studioSlugify(form.title) || "story", form.category, 960);

  async function uploadImage(file: File, folder: string) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("Use a JPG, PNG, or WebP image.");
    if (file.size > 8 * 1024 * 1024) throw new Error("Choose a photo under 8 MB.");
    const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
    const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await supabase.storage.from("blog-images").upload(path, file, {
      cacheControl: "31536000",
      contentType: file.type,
      upsert: false,
    });
    if (error) throw error;
    return supabase.storage.from("blog-images").getPublicUrl(path).data.publicUrl;
  }

  async function uploadCover(file: File) {
    try {
      const url = await uploadImage(file, "covers");
      setForm((prev) => ({ ...prev, coverUrl: url }));
      setNotice("Cover photo ready.");
      setErrors({});
    } catch (err) {
      setErrors({ posts: err instanceof Error ? err.message : "Could not upload that photo." });
    }
  }

  async function uploadInline(file: File) {
    try {
      const url = await uploadImage(file, "inline");
      const start = insertAt.current.start;
      const end = insertAt.current.end;
      setForm((prev) => {
        const value = prev.content;
        const lead = start > 0 && value.charAt(start - 1) !== "\n" ? "\n\n" : "";
        return { ...prev, content: `${value.slice(0, start)}${lead}![](${url})\n\n${value.slice(end)}` };
      });
      setNotice("Photo inserted.");
      setErrors({});
    } catch (err) {
      setErrors({ posts: err instanceof Error ? err.message : "Could not upload that photo." });
    }
  }

  useEffect(() => {
    const hash = window.location.hash.replace("#", "");
    if (hash === "stories" || hash === "comments" || hash === "submissions") setTab(hash);
    try {
      const text = sessionStorage.getItem("bloomly-studio-mail");
      if (!text) return;
      sessionStorage.removeItem("bloomly-studio-mail");
      setNotice(text);
    } catch {
      /* session storage can be blocked */
    }
  }, []);

  const loadDesk = useCallback(async () => {
    const probe = await supabase.from("posts").select("featured, cover_theme, author_anonymous").limit(1);
    const captionProbe = await supabase.from("posts").select("cover_image_caption").limit(1);
    const creditProbe = await supabase.from("posts").select("cover_image_credit").limit(1);
    const notifyProbe = await supabase.from("posts").select("notified_at").limit(1);
    const hasColumns = !probe.error;
    const hasCaption = !captionProbe.error;
    const hasCredit = !creditProbe.error;
    const hasNotified = !notifyProbe.error;
    setColumns(hasColumns);
    setCaptionColumn(hasCaption);
    setCreditColumn(hasCredit);
    const [postRes, submissionRes, commentRes] = await Promise.all([
      supabase.from("posts").select(studioPostSelect({ columns: hasColumns, caption: hasCaption, credit: hasCredit, notified: hasNotified })).order("updated_at", { ascending: false }).limit(200),
      supabase.from("story_submissions").select("id, title, body, is_anonymous, author_name, email, status, created_at").eq("status", "pending").order("created_at", { ascending: false }).limit(100),
      supabase.from("comments").select("id, post_id, nick, text, timestamp, user_id, status").in("status", ["pending", "hidden"]).order("timestamp", { ascending: false }).limit(200),
    ]);
    setPosts((postRes.data || []) as unknown as StudioPost[]);
    setSubmissions((submissionRes.data || []) as StorySubmission[]);
    setComments((commentRes.data || []) as BlogComment[]);
    setErrors({
      posts: postRes.error?.message || "",
      submissions: submissionRes.error?.message || "",
      comments: commentRes.error?.message || "",
    });
  }, [supabase]);

  useEffect(() => {
    let cancelled = false;
    async function open() {
      const { data: userData } = await supabase.auth.getUser();
      const name = userData.user?.email?.split("@")[0] || "Bloomly";
      if (!cancelled) setProfileName(name);
      if (mode === "desk") {
        await loadDesk();
        if (!cancelled) setReady(true);
        return;
      }
      const probe = await supabase.from("posts").select("featured, cover_theme, author_anonymous").limit(1);
      const captionProbe = await supabase.from("posts").select("cover_image_caption").limit(1);
      const creditProbe = await supabase.from("posts").select("cover_image_credit").limit(1);
      const notifyProbe = await supabase.from("posts").select("notified_at").limit(1);
      const hasColumns = !probe.error;
      const hasCaption = !captionProbe.error;
      const hasCredit = !creditProbe.error;
      const hasNotified = !notifyProbe.error;
      if (!cancelled) {
        setColumns(hasColumns);
        setCaptionColumn(hasCaption);
        setCreditColumn(hasCredit);
      }
      const id = params.get("id");
      const submissionId = params.get("submission");
      const columnList = studioPostSelect({ columns: hasColumns, caption: hasCaption, credit: hasCredit, notified: hasNotified });
      const postQuery = id
        ? supabase.from("posts").select(columnList).eq("id", id).maybeSingle()
        : Promise.resolve({ data: null, error: null });
      const submissionQuery = submissionId
        ? supabase.from("story_submissions").select("id, title, body, is_anonymous, author_name, email, status, created_at").eq("id", submissionId).maybeSingle()
        : Promise.resolve({ data: null, error: null });
      const taggedQuery = submissionId && !id
        ? supabase.from("posts").select(columnList).contains("tags", [`submission:${submissionId}`]).limit(1)
        : Promise.resolve({ data: [], error: null });
      const [postRes, submissionRes, taggedRes] = await Promise.all([postQuery, submissionQuery, taggedQuery]);
      if (cancelled) return;
      if (postRes.error) setErrors({ posts: postRes.error.message });
      const tagged = Array.isArray(taggedRes.data) ? (taggedRes.data[0] as unknown as StudioPost | undefined) : null;
      const post = (postRes.data as unknown as StudioPost | null) || tagged || null;
      const submission = submissionRes.data as StorySubmission | null;
      if (id && !post) {
        setErrors({ posts: "That story is not in the studio." });
      } else if (post) {
        const next = fromPost(post, submissionId);
        if (submission?.email) next.email = submission.email;
        setForm(next);
      } else if (submission) {
        setForm({
          ...blankForm(submission.is_anonymous ? "Anonymous" : submission.author_name || name),
          submissionId: submission.id,
          title: submission.title,
          content: submission.body,
          excerpt: studioPlainExcerpt(submission.body),
          anonymous: submission.is_anonymous,
          author: submission.is_anonymous ? "Anonymous" : submission.author_name || "",
          email: submission.email || "",
        });
      } else {
        setForm(blankForm(name));
      }
      setReady(true);
    }
    void open();
    return () => {
      cancelled = true;
    };
  }, [loadDesk, mode, params, supabase]);

  function touchStories() {
    try {
      localStorage.setItem("bloomly:stories-revision", String(Date.now()));
    } catch {
      /* A private window can block storage. The next public load still fetches with no-store. */
    }
  }

  async function clearOtherFeatured(keepId: number | null) {
    const { data } = await supabase.from("posts").select("id, tags").contains("tags", ["featured"]);
    for (const row of data || []) {
      if (keepId && row.id === keepId) continue;
      const tags = studioTags(row.tags as string[]).filter((tag) => tag !== "featured");
      await writePost(supabase, { tags, featured: false, updated_at: new Date().toISOString() }, row.id, columns);
    }
  }

  async function save(intent: "draft" | "publish") {
    if (!form.title.trim()) {
      setErrors({ posts: "A title is required." });
      return;
    }
    setErrors({});
    const status = intent === "publish" ? "published" : "draft";
    const excerpt = form.excerpt.trim() || studioPlainExcerpt(form.content);
    const author = form.anonymous ? "Anonymous" : form.author.trim() || profileName;
    const category = STUDIO_CATEGORIES.find((item) => item.slug === form.category) || STUDIO_CATEGORIES[0];
    let slug = form.slug;
    if (!slug || !form.id) {
      const base = studioSlugify(form.title) || "story";
      slug = base;
      for (let n = 1; n < 40; n += 1) {
        const candidate = n === 1 ? base : `${base}-${n}`;
        let query = supabase.from("posts").select("id").eq("slug", candidate);
        if (form.id) query = query.neq("id", form.id);
        const { data } = await query.maybeSingle();
        if (!data) {
          slug = candidate;
          break;
        }
      }
    }
    if (form.featured) await clearOtherFeatured(form.id);
    const payload = {
      title: form.title.trim(),
      slug,
      excerpt,
      summary: excerpt,
      content: form.content,
      content_html: studioRenderMarkdown(form.content),
      status,
      published: status === "published",
      category: category.label,
      category_slug: category.slug,
      author,
      tags: studioWithTags(form.tags, {
        featured: form.featured,
        anonymous: form.anonymous,
        submissionId: form.submissionId,
      }),
      read_time_minutes: studioReadingMinutes(`${form.content} ${excerpt}`),
      content_type: "blog",
      featured: form.featured,
      author_anonymous: form.anonymous,
      cover_image_url: form.coverUrl || null,
      cover_image_caption: form.caption.trim() || null,
      cover_image_credit: form.credit.trim() || null,
      published_at: status === "published" ? form.publishedAt || new Date().toISOString() : form.publishedAt,
      url: form.url.startsWith("/blog/") ? form.url : `/story/${encodeURIComponent(slug)}`,
      updated_at: new Date().toISOString(),
    };
    const body: Record<string, unknown> = { ...payload };
    if (!captionColumn) delete body.cover_image_caption;
    if (!creditColumn) delete body.cover_image_credit;
    const saved = await writePost(supabase, body, form.id, columns);
    touchStories();
    if (intent === "publish" && form.notifyReaders && !form.notifiedAt) {
      let message = "Story email skipped. The notifier did not answer.";
      try {
        const { data } = await supabase.functions.invoke("notify-subscribers", {
          body: { post_id: saved.id, notify: true },
        });
        if (data && typeof data.message === "string") message = data.message;
      } catch {
        message = "Story email skipped. The notifier did not answer.";
      }
      try {
        sessionStorage.setItem("bloomly-studio-mail", message);
      } catch {
        /* the desk notice is optional */
      }
    }
    if (form.submissionId && intent === "publish") {
      const { error } = await supabase
        .from("story_submissions")
        .update({ status: "approved", reviewed_at: new Date().toISOString() })
        .eq("id", form.submissionId);
      if (error) throw error;
    }
    if (intent === "publish") {
      router.push("/admin/#stories");
      return;
    }
    setNotice("Draft saved.");
    setForm((prev) => ({ ...prev, id: saved.id, slug, status: "draft", excerpt, url: payload.url }));
    if (!params.get("id")) {
      const next = new URLSearchParams();
      next.set("id", String(saved.id));
      if (form.submissionId) next.set("submission", form.submissionId);
      router.replace(`/admin/editor/?${next.toString()}`);
    }
  }

  async function signOut() {
    await supabase.auth.signOut();
    router.replace("/login/");
  }

  const words = studioWordCount(form.content);
  const minutes = studioReadingMinutes(`${form.content} ${form.excerpt}`);
  const publishedCount = posts.filter((post) => post.status === "published").length;
  const error = errors[mode === "editor" ? "posts" : tab] || "";

  function formatSelection(kind: "bold" | "italic" | "subheading" | "quote" | "list") {
    const area = document.getElementById("story-body") as HTMLTextAreaElement | null;
    if (!area) return;
    const start = area.selectionStart;
    const end = area.selectionEnd;
    const value = area.value;
    const selected = value.slice(start, end);
    let next = value;
    let cursorStart = start;
    let cursorEnd = end;
    if (kind === "bold" || kind === "italic") {
      const token = kind === "bold" ? "**" : "*";
      const inner = selected || (kind === "bold" ? "bold" : "italic");
      next = value.slice(0, start) + token + inner + token + value.slice(end);
      cursorStart = start + token.length;
      cursorEnd = cursorStart + inner.length;
    } else {
      const prefix = kind === "subheading" ? "## " : kind === "quote" ? "> " : "- ";
      const block = (selected || (kind === "subheading" ? "Subheading" : kind === "quote" ? "A line worth keeping." : "List item"))
        .split("\n")
        .map((line) => prefix + line.replace(/^(## |> |- )/, ""))
        .join("\n");
      const lead = start > 0 && value.charAt(start - 1) !== "\n" ? "\n\n" : "";
      next = value.slice(0, start) + lead + block + value.slice(end);
      cursorStart = start + lead.length + prefix.length;
      cursorEnd = start + lead.length + block.length;
    }
    setForm((prev) => ({ ...prev, content: next }));
    requestAnimationFrame(() => {
      area.focus();
      area.setSelectionRange(cursorStart, cursorEnd);
    });
  }

  return (
    <div className="studio-app">
      <div className={mode === "editor" ? "studio studio-editor" : "studio"}>
        <header className="studio-top">
          <Link className="studio-brand" href="/admin/">
            <Leaf />
            Bloomly Studio
          </Link>
          <div className="studio-top-actions">
            <Link className="studio-text-link" href="/admin/mail/">
              Registered mail
            </Link>
            <a className="studio-text-link" href="https://bloomly.co.ke/" target="_blank" rel="noopener noreferrer">
              View live site
            </a>
            <button type="button" className="studio-text-link" onClick={() => void signOut()}>
              Sign out
            </button>
            {mode === "desk" ? (
              <Link className="studio-btn studio-btn-primary" href="/admin/editor/">
                + New Story
              </Link>
            ) : (
              <Link className="studio-text-link" href={form.submissionId ? "/admin/#submissions" : "/admin/#stories"}>
                Back to queue
              </Link>
            )}
          </div>
        </header>

        {mode === "desk" ? (
          <section className="studio-stats" aria-label="Studio summary">
            <article className="studio-stat">
              <span>Published stories</span>
              <strong>{publishedCount}</strong>
            </article>
            <article className={submissions.length > 0 ? "studio-stat is-alert" : "studio-stat"}>
              <span>Pending submissions</span>
              <strong>{submissions.length}</strong>
            </article>
            <article className="studio-stat">
              <span>Pending comments</span>
              <strong>{comments.length}</strong>
            </article>
          </section>
        ) : null}

        {notice ? <p className="studio-note">{notice}</p> : null}
        {error ? <p className="studio-banner">{error}</p> : null}

        {mode === "desk" ? (
          <>
            <div className="studio-tabs" role="tablist">
              {(
                [
                  ["submissions", "Pending Submissions", submissions.length],
                  ["stories", "Published & Drafts", posts.length],
                  ["comments", "Comment Moderation", comments.length],
                ] as const
              ).map(([id, label, count]) => (
                <button
                  key={id}
                  type="button"
                  className="studio-tab"
                  role="tab"
                  aria-selected={tab === id}
                  onClick={() => setTab(id)}
                >
                  {label}
                  <b>{count}</b>
                </button>
              ))}
            </div>
            {!ready ? <p className="studio-empty">Opening the studio…</p> : null}
            {ready && tab === "submissions" ? (
              submissions.length === 0 ? (
                <div className="studio-empty">
                  <p>No stories waiting. Submissions from Share a story land here.</p>
                </div>
              ) : (
                <div className="studio-list">
                  {submissions.map((row) => (
                    <article key={row.id} className="studio-item">
                      <div className="studio-kicker">
                        <span>{studioWhen(row.created_at)}</span>
                        {row.is_anonymous ? (
                          <span className="studio-badge studio-badge-anon">Anonymous</span>
                        ) : (
                          <span>{row.author_name || "Reader"}</span>
                        )}
                      </div>
                      <h2>{row.title}</h2>
                      <p className="studio-excerpt">{studioPlainExcerpt(row.body)}</p>
                      <div className="studio-item-foot">
                        <Link className="studio-btn studio-btn-primary" href={`/admin/editor/?submission=${encodeURIComponent(row.id)}`}>
                          Review & Edit
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
              )
            ) : null}
            {ready && tab === "stories" ? (
              posts.length === 0 ? (
                <div className="studio-empty">
                  <p>No stories yet. Start one with New Story.</p>
                </div>
              ) : (
                <div className="studio-list">
                  {posts
                    .slice()
                    .sort((a, b) => Number(studioIsFeatured(b)) - Number(studioIsFeatured(a)))
                    .map((post) => {
                      const published = post.status === "published";
                      const featured = studioIsFeatured(post);
                      return (
                        <article key={post.id} className="studio-item studio-story-row">
                          <div className="studio-story-main">
                            <div className="studio-badges">
                              <span className={published ? "studio-badge studio-badge-published" : "studio-badge"}>
                                {published ? "Published" : "Draft"}
                              </span>
                              <span>{studioCategory(post).label}</span>
                              <span>
                                {post.read_time_minutes || studioReadingMinutes(`${post.content || ""} ${post.excerpt || ""}`)} min read
                              </span>
                            </div>
                            <h2>
                              <a href={studioHref(post)}>{post.title || "Untitled"}</a>
                            </h2>
                            <p>{studioAuthor(post)}</p>
                          </div>
                          <div className="studio-row-actions">
                            <button
                              type="button"
                              className={featured ? "studio-star is-on" : "studio-star"}
                              aria-pressed={featured}
                              aria-label={featured ? "Featured in the homepage hero" : "Feature this story in the homepage hero"}
                              onClick={() => {
                                void (async () => {
                                  if (!featured) await clearOtherFeatured(post.id);
                                  await writePost(
                                    supabase,
                                    {
                                      tags: studioWithTags(post.tags, {
                                        featured: !featured,
                                        cover: studioCoverId(post),
                                        anonymous: studioIsAnonymous(post),
                                      }),
                                      featured: !featured,
                                      updated_at: new Date().toISOString(),
                                    },
                                    post.id,
                                    columns
                                  );
                                  setNotice(
                                    !featured
                                      ? post.status === "published"
                                        ? "Homepage hero updated."
                                        : "Marked for the homepage. It appears there once the story is published."
                                      : "Removed from the homepage hero."
                                  );
                                  touchStories();
                                  await loadDesk();
                                })();
                              }}
                            >
                              <svg viewBox="0 0 24 24" aria-hidden="true">
                                <path d="m12 3.6 2.1 4.6 5 .6-3.7 3.4.9 5-4.3-2.4L7.7 17l.9-5L4.9 8.8l5-.6L12 3.6z" />
                              </svg>
                            </button>
                            <Link className="studio-btn studio-btn-stone" href={`/admin/editor/?id=${post.id}`}>
                              Edit
                            </Link>
                            <button
                              type="button"
                              className="studio-btn studio-btn-quiet studio-btn-danger"
                              onClick={() =>
                                setDialog({
                                  kind: "delete",
                                  id: post.id,
                                  title: post.title,
                                  staticPage: (post.url || "").startsWith("/blog/"),
                                })
                              }
                            >
                              Delete
                            </button>
                          </div>
                        </article>
                      );
                    })}
                </div>
              )
            ) : null}
            {ready && tab === "comments" ? (
              comments.length === 0 ? (
                <div className="studio-empty">
                  <p>No comments waiting for review.</p>
                </div>
              ) : (
                <div className="studio-list">
                  {comments.map((comment) => {
                    const storyName = posts.find((post) => post.slug === comment.post_id || String(post.id) === String(comment.post_id))?.title || comment.post_id;
                    return (
                      <article key={comment.id} className="studio-item studio-comment">
                        <div className="studio-kicker">
                          <span>{storyName}</span>
                          <span className="studio-badge studio-badge-pending">{comment.status || "pending"}</span>
                        </div>
                        <h3>{comment.nick || "Reader"}</h3>
                        <p>{comment.text}</p>
                        <div className="studio-item-foot">
                          <span className="studio-text-link">{studioWhen(comment.timestamp)}</span>
                          <div className="studio-row-actions">
                            <button
                              type="button"
                              className="studio-btn studio-btn-primary"
                              onClick={() => {
                                void supabase.from("comments").update({ status: "visible" }).eq("id", comment.id).then(() => loadDesk());
                              }}
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              className="studio-btn studio-btn-quiet studio-btn-danger"
                              onClick={() => {
                                void supabase.from("comments").delete().eq("id", comment.id).then(() => loadDesk());
                              }}
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )
            ) : null}
          </>
        ) : (
          <div className="studio-split">
            <div className="studio-canvas">
              <label className="studio-sr" htmlFor="story-title">
                Story title
              </label>
              <input
                id="story-title"
                className="studio-title"
                placeholder="Story title"
                value={form.title}
                onChange={(event) => setForm((prev) => ({ ...prev, title: event.target.value }))}
              />
              <label className="studio-sr" htmlFor="story-excerpt">
                Short excerpt
              </label>
              <textarea
                id="story-excerpt"
                className="studio-excerpt-input"
                rows={2}
                placeholder="Short excerpt"
                value={form.excerpt}
                onChange={(event) => setForm((prev) => ({ ...prev, excerpt: event.target.value }))}
              />
              <div className="studio-toolbar" role="toolbar" aria-label="Formatting">
                {(
                  [
                    ["bold", "B"],
                    ["italic", "I"],
                    ["subheading", "Subheading"],
                    ["quote", "Pull quote"],
                    ["list", "Bullet list"],
                  ] as const
                ).map(([kind, label]) => (
                  <button
                    key={kind}
                    type="button"
                    className="studio-tool"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => formatSelection(kind)}
                  >
                    {kind === "bold" ? <strong>{label}</strong> : kind === "italic" ? <em>{label}</em> : label}
                  </button>
                ))}
                <button
                  type="button"
                  className="studio-tool"
                  onMouseDown={(event) => {
                    event.preventDefault();
                    const area = document.getElementById("story-body") as HTMLTextAreaElement | null;
                    insertAt.current = {
                      start: area ? area.selectionStart : form.content.length,
                      end: area ? area.selectionEnd : form.content.length,
                    };
                  }}
                  onClick={() => inlineFileRef.current?.click()}
                >
                  Insert photo
                </button>
                <input
                  ref={inlineFileRef}
                  className="studio-sr"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) void uploadInline(file);
                  }}
                />
              </div>
              <label className="studio-sr" htmlFor="story-body">
                Story
              </label>
              <textarea
                id="story-body"
                className="studio-body"
                placeholder="Write the story…"
                value={form.content}
                onChange={(event) => setForm((prev) => ({ ...prev, content: event.target.value }))}
              />
              <p className="studio-count" aria-live="polite">
                {words} words · {minutes} min read
              </p>
            </div>
            <aside className="studio-side">
              <div className="studio-field">
                <span>Status</span>
                <div className="studio-switch" role="group" aria-label="Status">
                  <button type="button" aria-pressed={form.status !== "published"} onClick={() => setForm((prev) => ({ ...prev, status: "draft" }))}>
                    Draft
                  </button>
                  <button type="button" aria-pressed={form.status === "published"} onClick={() => setForm((prev) => ({ ...prev, status: "published" }))}>
                    Published
                  </button>
                </div>
              </div>
              <button
                type="button"
                className="studio-check"
                aria-pressed={form.featured}
                onClick={() => setForm((prev) => ({ ...prev, featured: !prev.featured }))}
              >
                <span>Feature on Homepage</span>
                <i />
              </button>
              <button
                type="button"
                className="studio-check"
                aria-pressed={form.notifyReaders}
                onClick={() => setForm((prev) => ({ ...prev, notifyReaders: !prev.notifyReaders }))}
              >
                <span>Notify registered readers by email</span>
                <i />
              </button>
              {form.notifiedAt ? <p className="studio-email">Readers were emailed for this story.</p> : null}
              <label className="studio-field">
                <span>Category</span>
                <select
                  className="studio-select"
                  value={form.category}
                  onChange={(event) => setForm((prev) => ({ ...prev, category: event.target.value as StudioCategorySlug }))}
                >
                  {STUDIO_CATEGORIES.map((category) => (
                    <option key={category.slug} value={category.slug}>
                      {category.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="studio-field">
                <span>Author display</span>
                <input
                  className="studio-input"
                  value={form.anonymous ? "Anonymous" : form.author}
                  disabled={form.anonymous}
                  onChange={(event) => setForm((prev) => ({ ...prev, author: event.target.value }))}
                />
              </label>
              <button
                type="button"
                className="studio-check"
                aria-pressed={form.anonymous}
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    anonymous: !prev.anonymous,
                    author: prev.anonymous && prev.author === "Anonymous" ? profileName : prev.author,
                  }))
                }
              >
                <span>Publish as Anonymous</span>
                <i />
              </button>
              <div className="studio-field">
                <span>Cover photo</span>
                <button
                  type="button"
                  className={coverDrag ? "studio-upload is-drag" : "studio-upload"}
                  onClick={() => coverFileRef.current?.click()}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setCoverDrag(true);
                  }}
                  onDragLeave={() => setCoverDrag(false)}
                  onDrop={(event) => {
                    event.preventDefault();
                    setCoverDrag(false);
                    const file = event.dataTransfer.files?.[0];
                    if (file) void uploadCover(file);
                  }}
                >
                  <img className="studio-cover-preview" alt="" src={coverPreview} />
                  <span className="studio-upload-label">Upload cover photo</span>
                </button>
                <input
                  ref={coverFileRef}
                  className="studio-sr"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) void uploadCover(file);
                  }}
                />
              </div>
              <div className="studio-field">
                <span>Choose from calm presets</span>
                <div className="studio-covers">
                  {STUDIO_PHOTOS.map((photo) => (
                    <button
                      key={photo.id}
                      type="button"
                      className="studio-cover"
                      aria-label={photo.label}
                      aria-pressed={form.coverUrl.includes(photo.unsplash)}
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          coverUrl: studioPhotoSrc(photo.unsplash, 1600),
                          caption: prev.caption || photo.credit,
                        }))
                      }
                    >
                      <img src={studioPhotoSrc(photo.unsplash, 240)} alt="" />
                    </button>
                  ))}
                </div>
              </div>
              <label className="studio-field">
                <span>Photo description</span>
                <input
                  className="studio-input"
                  placeholder="Optional"
                  value={form.caption}
                  onChange={(event) => setForm((prev) => ({ ...prev, caption: event.target.value }))}
                />
              </label>
              <label className="studio-field">
                <span>Photo owner</span>
                <input
                  className="studio-input"
                  placeholder="Name of the photographer or illustrator"
                  value={form.credit}
                  onChange={(event) => setForm((prev) => ({ ...prev, credit: event.target.value }))}
                />
              </label>
              {form.email ? <p className="studio-email">Submitted from {form.email}</p> : null}
              <div className="studio-actions">
                <button type="button" className="studio-btn studio-btn-stone" onClick={() => void save("draft").catch((err: Error) => setErrors({ posts: err.message }))}>
                  Save Draft
                </button>
                <button type="button" className="studio-btn studio-btn-primary" onClick={() => void save("publish").catch((err: Error) => setErrors({ posts: err.message }))}>
                  {form.submissionId ? "Approve & Publish" : "Publish Story"}
                </button>
                {form.submissionId ? (
                  <button
                    type="button"
                    className="studio-btn studio-btn-quiet studio-btn-danger"
                    onClick={() => setDialog({ kind: "reject", id: form.submissionId || "", title: form.title })}
                  >
                    Archive / Reject
                  </button>
                ) : null}
              </div>
            </aside>
          </div>
        )}

        {dialog ? (
          <div className="studio-modal" role="dialog" aria-modal="true" aria-labelledby="studio-dialog-title">
            <div className="studio-modal-card">
              <h2 id="studio-dialog-title">{dialog.kind === "reject" ? "Archive this submission?" : "Delete this story?"}</h2>
              <p>
                <strong>{dialog.title || "Untitled"}.</strong>{" "}
                {dialog.kind === "reject"
                  ? "It leaves the queue and is not published."
                  : dialog.staticPage
                    ? "This removes the studio record. The story page already on the site stays up."
                    : "This removes the story from the studio and from the public reader."}
              </p>
              <div className="studio-modal-actions">
                <button type="button" className="studio-btn studio-btn-stone" onClick={() => setDialog(null)}>
                  Keep
                </button>
                <button
                  type="button"
                  className={dialog.kind === "reject" ? "studio-btn studio-btn-primary" : "studio-btn studio-btn-danger-solid"}
                  onClick={() => {
                    const current = dialog;
                    setDialog(null);
                    void (async () => {
                      if (current.kind === "delete") {
                        const { error: deleteError } = await supabase.from("posts").delete().eq("id", current.id);
                        if (deleteError) {
                          setErrors({ stories: deleteError.message });
                          return;
                        }
                        touchStories();
                        setNotice("Story deleted.");
                        await loadDesk();
                        return;
                      }
                      const { error: rejectError } = await supabase
                        .from("story_submissions")
                        .update({ status: "declined", reviewed_at: new Date().toISOString() })
                        .eq("id", current.id);
                      if (rejectError) {
                        setErrors({ posts: rejectError.message });
                        return;
                      }
                      router.push("/admin/#submissions");
                    })();
                  }}
                >
                  {dialog.kind === "reject" ? "Archive" : "Delete"}
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
