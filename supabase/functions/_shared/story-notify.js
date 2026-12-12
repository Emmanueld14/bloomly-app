/**
 * Once-only new-story email decisions. No network calls.
 * The Edge Function and the local dry run share this file.
 */

export const STORY_BATCH_SIZE = 50;

export function normalizeEmail(value) {
  return String(value || "").trim().toLowerCase();
}

export function isPublishedStory(post) {
  if (!post) return false;
  return post.published === true || String(post.status || "") === "published";
}

function readerOptedOut(profile) {
  return profile.email_notifications === false || profile.is_active === false;
}

export function selectRecipients({ profiles = [], subscribers = [] } = {}) {
  const optedOut = new Set();
  for (const profile of profiles) {
    const email = normalizeEmail(profile && profile.email);
    if (email && readerOptedOut(profile)) optedOut.add(email);
  }
  for (const subscriber of subscribers) {
    const email = normalizeEmail(subscriber && subscriber.email);
    if (email && subscriber.unsubscribed_at) optedOut.add(email);
  }

  const byEmail = new Map();
  for (const profile of profiles) {
    const email = normalizeEmail(profile && profile.email);
    if (!email || optedOut.has(email) || readerOptedOut(profile)) continue;
    byEmail.set(email, {
      email,
      name: String(profile.display_name || profile.name || "").trim(),
      token: profile.unsubscribe_token || null,
    });
  }

  for (const subscriber of subscribers) {
    const email = normalizeEmail(subscriber && subscriber.email);
    if (!email || optedOut.has(email) || subscriber.unsubscribed_at) continue;
    const subscriberName = String(subscriber.name || "").trim();
    const current = byEmail.get(email);
    if (!current) {
      byEmail.set(email, {
        email,
        name: subscriberName,
        token: subscriber.unsubscribe_token || null,
      });
      continue;
    }
    if (subscriber.unsubscribe_token) current.token = subscriber.unsubscribe_token;
    if (!current.name && subscriberName) current.name = subscriberName;
  }

  return [...byEmail.values()];
}

export function chunkRecipients(items, size = STORY_BATCH_SIZE) {
  const chunkSize = Math.max(1, Number(size) || STORY_BATCH_SIZE);
  const chunks = [];
  for (let index = 0; index < items.length; index += chunkSize) {
    chunks.push(items.slice(index, index + chunkSize));
  }
  return chunks;
}

export function planStoryNotify({
  post,
  profiles = [],
  subscribers = [],
  notify = true,
  resendApiKey = "",
  resendFromEmail = "",
  dryRun = false,
} = {}) {
  if (notify === false) {
    return { action: "skip", reason: "not_requested", recipients: [] };
  }
  if (!isPublishedStory(post)) {
    return { action: "skip", reason: "not_published", recipients: [] };
  }
  if (post.notified_at) {
    return { action: "skip", reason: "already_notified", recipients: [] };
  }
  const missing = [];
  if (!resendApiKey) missing.push("RESEND_API_KEY");
  if (!resendFromEmail) missing.push("RESEND_FROM_EMAIL");
  if (missing.length) {
    return { action: "skip", reason: "missing_env", missing, recipients: [] };
  }
  const recipients = selectRecipients({ profiles, subscribers });
  if (!recipients.length) {
    return { action: "skip", reason: "no_recipients", recipients: [] };
  }
  if (dryRun) {
    return { action: "dry_run", reason: "dry_run", recipients };
  }
  return { action: "send", recipients };
}

export function storyNotifyMessage(plan) {
  if (plan && (plan.action === "send" || plan.email_status === "queued")) {
    return "Story email queued.";
  }
  if (plan && plan.reason === "already_notified") {
    return "Story email already sent.";
  }
  if (plan && plan.reason === "missing_env") {
    const missing = (plan.missing || []).join(" and ") || "RESEND_API_KEY or RESEND_FROM_EMAIL";
    return `Story email skipped. ${missing} is not set.`;
  }
  if (plan && plan.reason === "no_recipients") {
    return "Story email skipped. No opted-in readers.";
  }
  if (plan && plan.reason === "dry_run") {
    return "Dry run. No email was sent.";
  }
  if (plan && plan.reason === "not_published") {
    return "Story email skipped. The story is not published.";
  }
  if (plan && plan.reason === "provider_failed") {
    return "Story email skipped. The mail provider did not accept it.";
  }
  return "Story email skipped.";
}

export function applyStoryUnsubscribe({ profiles = [], subscribers = [], token, at = "" } = {}) {
  const wanted = String(token || "").trim();
  const subscriber = subscribers.find((row) => String(row && row.unsubscribe_token) === wanted);
  if (!subscriber) return { ok: false };
  subscriber.unsubscribed_at = subscriber.unsubscribed_at || at || new Date().toISOString();
  const email = normalizeEmail(subscriber.email);
  for (const profile of profiles) {
    if (normalizeEmail(profile && profile.email) === email) {
      profile.email_notifications = false;
    }
  }
  return { ok: true, email };
}

export async function deliverStoryNotify(input, deps) {
  const plan = planStoryNotify(input);
  if (plan.action === "dry_run") {
    return {
      action: "dry_run",
      reason: "dry_run",
      email_status: "skipped",
      sent: 0,
      failed: 0,
      recipient_count: plan.recipients.length,
      message: storyNotifyMessage(plan),
    };
  }
  if (plan.action !== "send") {
    return {
      action: plan.action,
      reason: plan.reason,
      missing: plan.missing || [],
      email_status: "skipped",
      sent: 0,
      failed: 0,
      message: storyNotifyMessage(plan),
    };
  }

  const claimed = await deps.claim();
  if (!claimed) {
    const skipped = { action: "skip", reason: "already_notified" };
    return {
      action: "skip",
      reason: "already_notified",
      email_status: "skipped",
      sent: 0,
      failed: 0,
      message: storyNotifyMessage(skipped),
    };
  }

  const batches = chunkRecipients(plan.recipients, STORY_BATCH_SIZE);
  let sent = 0;
  let failed = 0;
  for (const batch of batches) {
    try {
      const result = await deps.deliver(batch);
      sent += Number(result && result.sent) || 0;
      failed += Number(result && result.failed) || 0;
    } catch {
      failed += batch.length;
    }
    if (deps.pause) await deps.pause();
  }

  if (sent === 0) {
    await deps.release();
    const failedPlan = { action: "skip", reason: "provider_failed" };
    return {
      action: "skip",
      reason: "provider_failed",
      email_status: "failed",
      sent: 0,
      failed,
      message: storyNotifyMessage(failedPlan),
    };
  }

  return {
    action: "send",
    email_status: "queued",
    sent,
    failed,
    message: storyNotifyMessage({ action: "send" }),
  };
}
