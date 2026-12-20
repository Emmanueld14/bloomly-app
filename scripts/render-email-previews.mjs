/**
 * Render Bloomly email previews locally and check the templates.
 * Does not open a network connection and does not send mail.
 */
import { mkdtemp, readFile, writeFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const repoRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const sourceUrl = new URL("../supabase/functions/_shared/email.js", import.meta.url);
const source = await readFile(sourceUrl, "utf8");
const tempDir = await mkdtemp(join(tmpdir(), "bloomly-email-"));
const modulePath = join(tempDir, "email.mjs");
await writeFile(modulePath, source);
const email = await import(pathToFileURL(modulePath).href);

const failures = [];

function assert(condition, message) {
  if (!condition) failures.push(message);
}

const welcome = email.buildWelcomeEmail({ name: "", email: "ada@example.com" });
const named = email.buildWelcomeEmail({ name: "Amina Wanjiku", email: "ada@example.com" });
const mailbox = email.buildWelcomeEmail({ name: "ada", email: "ada@example.com" });

assert(welcome.html.includes("Hi Friend,"), "empty name should greet Friend");
assert(welcome.text.startsWith("Hi Friend,"), "plain text should greet Friend");
assert(named.html.includes("Hi Amina Wanjiku,"), "a given name should be used");
assert(mailbox.html.includes("Hi Friend,"), "mailbox label should fall back to Friend");
assert(
  welcome.html.includes("Welcome to Bloomly, a place to grow without performing."),
  "welcome line missing",
);
assert(
  welcome.html.includes("honest reflections, study and life guides, and a calm space for young people in Kenya"),
  "welcome explanation missing",
);
assert(welcome.html.includes('href="https://bloomly.co.ke/blog/"'), "stories button missing");
assert(welcome.html.includes(">Explore Stories<"), "stories button label missing");
assert(welcome.html.includes('href="https://bloomly.co.ke/share/"'), "share link missing");
assert(welcome.html.includes(">Share a story<"), "share label missing");
assert(welcome.html.includes("1190"), "crisis number missing");
assert(welcome.html.includes("https://www.one2onekenya.org/help/call"), "One2One link missing");
assert(welcome.html.includes("max-width:580px"), "layout max width missing");
assert(welcome.html.includes("Georgia"), "serif heading font missing");
assert(welcome.html.includes("-apple-system, BlinkMacSystemFont, &#39;Segoe UI&#39;, sans-serif") || welcome.html.includes("-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"), "body font stack missing");
assert(welcome.html.includes("#FBFBF8") && welcome.html.includes("#FFFFFF") && welcome.html.includes("#E8E4DC") && welcome.html.includes("#0F766E"), "brand colors missing");
assert(welcome.html.includes("https://bloomly.co.ke/public/images/bloomly-logo-wordmark.png"), "welcome logo missing");
assert(welcome.html.includes("You&#39;re registered"), "registration label missing");
assert(welcome.html.includes("With warmth, Bloomly"), "welcome sign-off missing");
assert(welcome.text.includes("With warmth, Bloomly"), "welcome plain text missing the sign-off");
assert(!welcome.html.includes('href="#"'), "welcome has a placeholder link");
assert(welcome.text.includes("https://bloomly.co.ke/blog/"), "welcome text missing stories url");
assert(welcome.text.includes("https://bloomly.co.ke/share/"), "welcome text missing share url");

const token = "3f1c0a2e-7b64-4d2a-9c11-6e5a8b0d4f21";
const unsubscribeUrl = email.unsubscribeLink(token);
const sourceExcerpt = "The room was quiet enough to hear the kettle. She wrote one honest line and stopped. That was enough for the morning. This fourth sentence should not appear.";
const story = email.buildNewStoryEmail({
  title: "It's okay to reflect",
  slug: "deep-waters",
  excerpt: sourceExcerpt,
  category: "School & Study",
  read_time_minutes: 6,
  cover_image_url: "https://bloomly.co.ke/public/covers/deep-waters.jpg",
  caption: "Rain on the window",
  credit: "A quiet classroom",
  unsubscribeUrl,
});

assert(story.html.includes("Bloomly"), "wordmark missing");
assert(story.html.includes("Hi Friend,"), "missing name should greet Friend");
assert(story.text.includes("Hi Friend,"), "plain text should greet Friend");
assert(story.html.includes("New Story on Bloomly"), "story label missing");
assert(story.html.includes("1190"), "crisis number missing from the story footer");
assert(story.html.includes("https://www.one2onekenya.org/help/call"), "One2One link missing from the story footer");
assert(story.text.includes("1190"), "plain text missing the crisis number");
assert(story.html.includes('width="100%"'), "cover width missing");
assert(story.html.includes("border-radius:12px"), "cover corners missing");
assert(story.html.includes('alt="Rain on the window"'), "cover alt missing");
assert(story.html.includes("Rain on the window · A quiet classroom"), "caption credit line missing");
assert(story.html.includes("School &amp; Study"), "category pill missing");
assert(story.html.includes("6 min read"), "reading time missing");
assert(story.html.includes("It&#39;s okay to reflect"), "serif title missing");
assert(story.html.includes("The room was quiet enough to hear the kettle."), "first sentence missing");
assert(story.html.includes("That was enough for the morning."), "third sentence missing");
assert(!story.html.includes("This fourth sentence should not appear."), "excerpt ran past three sentences");
assert(story.html.includes('href="https://bloomly.co.ke/story/deep-waters"'), "story url missing");
assert(story.html.includes("#FBFBF8"), "story page background missing");
assert(story.html.includes("#0F766E"), "story accent missing");
assert(!story.html.includes("#1F6E6C"), "story mail should use the CSS accent");
assert(story.html.includes("With warmth, Bloomly"), "sign-off missing");
assert(story.html.includes("Manuel Muhunami"), "missing author should use the site byline");
assert(story.html.includes("max-width:580px"), "story card width missing");
assert(story.html.includes(">Read the full story<"), "story button label missing");
assert(
  story.html.includes(`href="${unsubscribeUrl.replace(/&/g, "&amp;")}"`),
  "unsubscribe href missing",
);
assert(/^https:\/\/xmhyjttyarskimsxcfhl\.supabase\.co\/functions\/v1\/unsubscribe-newsletter\?token=3f1c0a2e-7b64-4d2a-9c11-6e5a8b0d4f21&apikey=/.test(unsubscribeUrl), "unsubscribe is not a real token link");
assert(!unsubscribeUrl.includes("#"), "unsubscribe contains a hash");
assert(story.text.includes(unsubscribeUrl), "plain text missing unsubscribe url");
assert(story.text.includes("https://bloomly.co.ke/story/deep-waters"), "plain text missing story url");
assert(story.text.includes("With warmth, Bloomly"), "plain text missing the sign-off");
assert(welcome.html.includes("#FBFBF8"), "welcome page background missing");
assert(story.html.includes("#FEF3C7"), "story category chip missing");
assert(!story.html.includes('href="#"'), "story has a placeholder link");

const namedStory = email.buildNewStoryEmail({
  title: "A quiet page",
  slug: "quiet-page",
  excerpt: "One sentence only.",
  name: "Amina Wanjiku",
  email: "amina@example.com",
  unsubscribeUrl,
});
assert(namedStory.html.includes("Hi Amina,"), "story greeting should use the first name");
assert(namedStory.html.includes("Manuel Muhunami"), "story byline should use the site name when author is empty");
assert(!namedStory.html.includes("Hi Amina Wanjiku,"), "story greeting should not use the full name");
assert(namedStory.text.includes("Hi Amina,"), "plain text should use the first name");

const noCredit = email.buildNewStoryEmail({
  title: "A quiet page",
  slug: "quiet-page",
  excerpt: "One sentence only.",
  caption: "Only caption",
  credit: "",
  cover_image_url: "https://bloomly.co.ke/public/covers/deep-waters.jpg",
  unsubscribeUrl,
});
assert(!noCredit.html.includes("Only caption ·"), "caption line should hide when credit is empty");
assert(!noCredit.html.includes(" · "), "middot line should hide when credit is empty");

const noCaption = email.buildNewStoryEmail({
  title: "A quiet page",
  slug: "quiet-page",
  excerpt: "One sentence only.",
  caption: "",
  credit: "Secret credit",
  unsubscribeUrl,
});
assert(!noCaption.html.includes("Secret credit"), "credit should hide when caption is empty");

const anonymous = email.buildNewStoryEmail({
  title: "A quiet page",
  slug: "quiet-page",
  excerpt: "One sentence only.",
  author: "Someone",
  author_anonymous: true,
  unsubscribeUrl,
});
assert(anonymous.html.includes("Anonymous"), "anonymous stories keep that byline");
assert(!anonymous.html.includes("Someone"), "anonymous stories do not show the stored name");
assert(!noCaption.html.includes("border-radius:12px"), "cover image should hide when no cover url");

const outDir = join(repoRoot, "email", "previews");
await mkdir(outDir, { recursive: true });
await writeFile(join(outDir, "welcome.html"), welcome.html);
await writeFile(join(outDir, "welcome.txt"), welcome.text);
await writeFile(join(outDir, "new-story.html"), story.html);
await writeFile(join(outDir, "new-story.txt"), story.text);

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}

console.log(`Rendered previews in ${outDir}`);
console.log(`Unsubscribe link starts ${unsubscribeUrl.slice(0, 96)}…`);
