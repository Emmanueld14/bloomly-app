/**
 * Dry run for the one-time new-story email.
 * Uses an in-memory test double. Does not call Resend and does not send mail.
 */
import { readFile, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const failures = [];

function assert(condition, message) {
  if (!condition) failures.push(message);
}

async function loadModule(sourceUrl, filename) {
  const source = await readFile(sourceUrl, "utf8");
  const tempDir = await mkdtemp(join(tmpdir(), "bloomly-story-notify-"));
  const modulePath = join(tempDir, filename);
  await writeFile(modulePath, source);
  return import(pathToFileURL(modulePath).href);
}

const notify = await loadModule(new URL("../supabase/functions/_shared/story-notify.js", import.meta.url), "story-notify.mjs");
const email = await loadModule(new URL("../supabase/functions/_shared/email.js", import.meta.url), "email.mjs");

const originalFetch = globalThis.fetch;
let fetchCalls = 0;
globalThis.fetch = async () => {
  fetchCalls += 1;
  throw new Error("dry run must not fetch");
};

const published = {
  id: 7,
  title: "It's okay to reflect",
  slug: "deep-waters",
  summary: "The room was quiet enough to hear the kettle. She wrote one honest line and stopped. That was enough for the morning.",
  excerpt: "The room was quiet enough to hear the kettle. She wrote one honest line and stopped. That was enough for the morning.",
  category: "School & Study",
  read_time_minutes: 6,
  cover_image_url: "https://bloomly.co.ke/public/covers/deep-waters.jpg",
  cover_image_caption: "Rain on the window",
  cover_image_credit: "A quiet classroom",
  published: true,
  status: "published",
  notified_at: null,
  url: "https://bloomly.co.ke/blog/deep-waters/",
};

const profiles = [
  {
    id: "p-amina",
    email: "Amina@example.com",
    display_name: "Amina Wanjiku",
    email_notifications: true,
    is_active: true,
  },
  {
    id: "p-opt-out",
    email: "optout@example.com",
    display_name: "Opt Out",
    email_notifications: false,
    is_active: true,
  },
  {
    id: "p-closed",
    email: "closed@example.com",
    display_name: "Closed Account",
    email_notifications: true,
    is_active: false,
  },
];

const subscribers = [
  {
    email: "amina@example.com",
    name: "Amina Subscriber",
    unsubscribe_token: "3f1c0a2e-7b64-4d2a-9c11-6e5a8b0d4f21",
    unsubscribed_at: null,
  },
  {
    email: "juma@example.com",
    name: "Juma Otieno",
    unsubscribe_token: "11111111-1111-4111-8111-111111111111",
    unsubscribed_at: null,
  },
  {
    email: "optout@example.com",
    name: "Should Stay Out",
    unsubscribe_token: "22222222-2222-4222-8222-222222222222",
    unsubscribed_at: null,
  },
  {
    email: "gone@example.com",
    name: "Gone Reader",
    unsubscribe_token: "33333333-3333-4333-8333-333333333333",
    unsubscribed_at: "2026-12-01T00:00:00.000Z",
  },
];

const recipients = notify.selectRecipients({ profiles, subscribers });
const emails = recipients.map((row) => row.email);
assert(emails.includes("amina@example.com"), "opted-in registered reader should be included");
assert(emails.includes("juma@example.com"), "active subscriber should be included");
assert(!emails.includes("optout@example.com"), "reader with email_notifications false should be excluded");
assert(!emails.includes("gone@example.com"), "unsubscribed subscriber should be excluded");
assert(!emails.includes("closed@example.com"), "inactive account should be excluded");
assert(emails.filter((value) => value === "amina@example.com").length === 1, "a reader on both lists should be emailed once");

const amina = recipients.find((row) => row.email === "amina@example.com");
assert(amina && amina.name === "Amina Wanjiku", "profile name should win over the subscriber name");
assert(amina && amina.token === "3f1c0a2e-7b64-4d2a-9c11-6e5a8b0d4f21", "existing subscriber unsubscribe token should be kept");

const unsubscribeUrl = email.unsubscribeLink(amina.token);
const aminaMail = email.buildNewStoryEmail({
  ...published,
  name: amina.name,
  email: amina.email,
  caption: published.cover_image_caption,
  credit: published.cover_image_credit,
  unsubscribeUrl,
});
assert(aminaMail.html.includes("Hi Amina,"), "email should greet the first name");
assert(aminaMail.html.includes('width="100%"'), "cover should be full width");
assert(aminaMail.html.includes('alt="Rain on the window"'), "cover needs alt text");
assert(aminaMail.html.includes("Rain on the window · A quiet classroom"), "caption and credit should both show");
assert(aminaMail.html.includes(">Read the full story<"), "button label missing");
assert(aminaMail.html.includes('href="https://bloomly.co.ke/story/deep-waters"'), "story button should open the public story");
assert(aminaMail.html.includes("With warmth, Bloomly"), "story sign-off missing");
assert(aminaMail.html.includes("#0F766E"), "story accent missing");
assert(aminaMail.html.includes("1190"), "footer should keep 1190");
assert(aminaMail.html.includes("One2One Kenya"), "footer should keep One2One Kenya");
assert(!aminaMail.html.includes("Opt Out"), "opted-out reader should not appear in the email");
assert(!aminaMail.html.includes("Gone Reader"), "unsubscribed reader should not appear in the email");

const removed = notify.applyStoryUnsubscribe({
  profiles,
  subscribers,
  token: "11111111-1111-4111-8111-111111111111",
});
assert(removed.ok, "subscriber unsubscribe token should still match");
const jumaProfile = {
  id: "p-juma",
  email: "juma@example.com",
  display_name: "Juma Otieno",
  email_notifications: true,
  is_active: true,
};
profiles.push(jumaProfile);
notify.applyStoryUnsubscribe({
  profiles,
  subscribers,
  token: "11111111-1111-4111-8111-111111111111",
});
assert(jumaProfile.email_notifications === false, "unsubscribe should set the registered-reader flag");
const afterUnsubscribe = notify.selectRecipients({ profiles, subscribers }).map((row) => row.email);
assert(!afterUnsubscribe.includes("juma@example.com"), "a reader who unsubscribed should be excluded on the next send");

const many = Array.from({ length: 51 }, (_, index) => ({
  id: `reader-${index}`,
  email: `reader${index}@example.com`,
  display_name: `Reader ${index}`,
  email_notifications: true,
  is_active: true,
  unsubscribe_token: `44444444-4444-4444-8444-${String(index).padStart(12, "0")}`,
}));

const state = {
  post: { ...published, notified_at: null },
  profiles: many,
  subscribers: [],
  notify: true,
  resendApiKey: "test-double",
  resendFromEmail: "Bloomly <stories@example.com>",
};

const calls = [];
const deps = {
  async claim() {
    if (state.post.notified_at) return false;
    state.post.notified_at = "2026-12-12T15:00:00.000Z";
    return true;
  },
  async release() {
    state.post.notified_at = null;
  },
  async deliver(batch) {
    calls.push(batch.map((row) => row.email));
    return { sent: batch.length, failed: 0 };
  },
};

const first = await notify.deliverStoryNotify(state, deps);
const second = await notify.deliverStoryNotify(state, deps);
assert(first.email_status === "queued", "first publish should queue the email");
assert(first.sent === 51, "first publish should count every opted-in reader");
assert(calls.length === 2, "51 readers should be sent in two batches");
assert(calls[0].length === 50 && calls[1].length === 1, "batches should be 50 then the remainder");
assert(second.email_status === "skipped" && second.reason === "already_notified", "second save should not send again");
assert(second.sent === 0, "second save should report zero sends");
assert(calls.length === 2, "second save should not call the mailer");

const skipped = {
  post: { ...published, id: 8, notified_at: null },
  profiles: many,
  subscribers: [],
  notify: true,
  resendApiKey: "",
  resendFromEmail: "",
};
let skippedSends = 0;
const missing = await notify.deliverStoryNotify(skipped, {
  async claim() {
    skipped.post.notified_at = "set";
    return true;
  },
  async release() {},
  async deliver() {
    skippedSends += 1;
    return { sent: 1, failed: 0 };
  },
});
assert(missing.reason === "missing_env", "missing Resend secrets should skip");
assert(missing.missing.includes("RESEND_API_KEY") && missing.missing.includes("RESEND_FROM_EMAIL"), "skip should name both secrets");
assert(missing.message.includes("RESEND_API_KEY") && missing.message.includes("RESEND_FROM_EMAIL"), "skip message should say which secrets are missing");
assert(skippedSends === 0, "missing secrets should not send");
assert(skipped.post.notified_at === null, "a skipped send should leave the story eligible once secrets exist");

const hiddenCaption = email.buildNewStoryEmail({
  title: "A quiet page",
  slug: "quiet-page",
  excerpt: "One sentence only.",
  name: "Friend",
  caption: "Only caption",
  credit: "",
  cover_image_url: "https://bloomly.co.ke/public/covers/deep-waters.jpg",
  unsubscribeUrl,
});
assert(!hiddenCaption.html.includes("Only caption ·"), "caption line should hide when credit is missing");

globalThis.fetch = originalFetch;

if (fetchCalls !== 0) {
  failures.push(`dry run called fetch ${fetchCalls} times`);
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}

console.log("story notify dry run ok");
console.log(`first send queued ${first.sent} readers in ${calls.length} batches; second save sent ${second.sent}`);
console.log(`missing secrets: ${missing.missing.join(", ")}`);
