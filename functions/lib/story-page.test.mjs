import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { followingStories, paintStoryDocument, storyCoverUrl } from "./story-page.js";

const shell = readFileSync(new URL("../../story/index.html", import.meta.url), "utf8");

const post = {
  title: "Deep Waters",
  slug: "deep-waters",
  excerpt: "A reflective piece.",
  content: "Emotions run deep.\n\nThe waters are your emotions.",
  category_slug: "reflections",
  author: "Manuel Muhunami",
  read_time_minutes: 1,
  cover_image_url: "https://cdn.example/covers/deep-waters.jpg",
  cover_image_caption: "Deep ocean water surface",
  cover_image_credit: "Jonas Allert · Unsplash",
  status: "published",
  published: true,
};

const pool = [
  post,
  { title: "I Don't Know Anymore", slug: "i-dont-know-anymore", status: "published", published: true, cover_image_url: "https://cdn.example/covers/idk.jpg", category_slug: "poetry", read_time_minutes: 1, excerpt: "Heavy." },
  { title: "New Year, New me", slug: "new-year-new-me", status: "published", published: true, cover_image_url: "https://cdn.example/covers/year.jpg", category_slug: "reflections", read_time_minutes: 2 },
  { title: "Feel Like Giving Up", slug: "feel-like-giving-up-you-arent-alone", status: "published", published: true, cover_image_url: "/public/covers/feel-like-giving-up-you-arent-alone.jpg", category_slug: "guides", read_time_minutes: 2 },
];

test("story cover is the story's own image and nothing else", () => {
  assert.equal(storyCoverUrl(post), post.cover_image_url);
  assert.equal(storyCoverUrl({ cover_image_url: "" }), "");
  assert.equal(storyCoverUrl({ cover_image_url: "http://insecure.example/a.jpg" }), "");
});

test("first HTML contains the article, its cover, and more than one small next link", () => {
  const html = paintStoryDocument(shell, post, followingStories(pool, post.slug, 3));
  assert.equal(html.includes("Opening this story"), false);
  assert.match(html, /data-rendered-slug="deep-waters"/);
  assert.match(html, /data-post-id="deep-waters"/);
  assert.match(html, /<h1>Deep Waters<\/h1>/);
  assert.match(html, /Emotions run deep\./);
  assert.match(html, /The waters are your emotions\./);
  const hero = html.slice(html.indexOf('class="story-hero-photo"'), html.indexOf('class="story-reader-excerpt"'));
  assert.match(hero, /src="https:\/\/cdn\.example\/covers\/deep-waters\.jpg"/);
  assert.equal(hero.includes("/public/covers/"), false);
  assert.equal(hero.includes("og-image"), false);
  const next = html.slice(html.indexOf('class="story-next-list"'), html.indexOf('<section class="story-signup">'));
  const links = next.match(/class="story-next-link"/g) || [];
  assert.ok(links.length > 1, "expected more than one next story");
  assert.match(next, /width="96"/);
  assert.equal(next.includes("story-cover"), false);
  assert.ok(html.indexOf('class="article-body"') < html.indexOf('<section class="story-signup">'));
  assert.match(html, /rel="preload" as="image" href="https:\/\/cdn\.example\/covers\/deep-waters\.jpg"/);
});

test("story shell keeps one subscribe form", () => {
  const forms = shell.match(/data-newsletter-form/g) || [];
  assert.equal(forms.length, 1);
  assert.match(shell, /<section class="story-signup">[\s\S]*data-newsletter-form/);
  const footer = shell.slice(shell.indexOf('<footer class="footer">'));
  assert.equal(footer.includes("data-newsletter-form"), false);
});

test("following stories skip the open one and stay in order", () => {
  const next = followingStories(pool, "deep-waters", 3).map((item) => item.slug);
  assert.deepEqual(next, ["i-dont-know-anymore", "new-year-new-me", "feel-like-giving-up-you-arent-alone"]);
});
