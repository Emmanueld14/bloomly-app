export type AccountMail = {
  email: string | null;
  display_name: string | null;
  email_notifications: boolean | null;
  is_active: boolean | null;
};

export type NewsletterMail = {
  email: string | null;
  name: string | null;
  unsubscribed_at: string | null;
};

export type RegisteredMail = {
  email: string;
  displayName: string | null;
  hasAccount: boolean;
  hasNewsletter: boolean;
  optedIn: boolean;
  accountActive: boolean;
  unsubscribedAt: string | null;
};

type Bucket = {
  email: string;
  displayName: string | null;
  hasAccount: boolean;
  hasNewsletter: boolean;
  accountOptedOut: boolean;
  newsletterOptedOut: boolean;
  accountInactive: boolean;
  unsubscribedAt: string | null;
};

export function normalizeMail(value: string | null | undefined) {
  return String(value ?? "").trim().toLowerCase();
}

function usableAddress(value: string | null | undefined) {
  const email = normalizeMail(value);
  if (!email || !email.includes("@") || /\s/.test(email)) return "";
  return email;
}

function cleanName(value: string | null | undefined) {
  const name = String(value ?? "").trim();
  return name || null;
}

function laterStamp(current: string | null, next: string | null) {
  if (!next) return current;
  if (!current) return next;
  return Date.parse(next) > Date.parse(current) ? next : current;
}

export function mergeRegisteredMail(
  accounts: AccountMail[],
  newsletters: NewsletterMail[]
): RegisteredMail[] {
  const byEmail = new Map<string, Bucket>();

  function bucket(raw: string | null | undefined) {
    const key = usableAddress(raw);
    if (!key) return null;
    let row = byEmail.get(key);
    if (!row) {
      row = {
        email: String(raw).trim(),
        displayName: null,
        hasAccount: false,
        hasNewsletter: false,
        accountOptedOut: false,
        newsletterOptedOut: false,
        accountInactive: false,
        unsubscribedAt: null,
      };
      byEmail.set(key, row);
    }
    return row;
  }

  for (const account of accounts) {
    const row = bucket(account.email);
    if (!row) continue;
    row.hasAccount = true;
    if (account.email_notifications === false) row.accountOptedOut = true;
    if (account.is_active === false) row.accountInactive = true;
    if (!row.displayName) row.displayName = cleanName(account.display_name);
  }

  for (const subscriber of newsletters) {
    const row = bucket(subscriber.email);
    if (!row) continue;
    row.hasNewsletter = true;
    if (subscriber.unsubscribed_at) {
      row.newsletterOptedOut = true;
      row.unsubscribedAt = laterStamp(row.unsubscribedAt, subscriber.unsubscribed_at);
    }
    if (!row.displayName) row.displayName = cleanName(subscriber.name);
  }

  return [...byEmail.values()]
    .map((row) => ({
      email: row.email,
      displayName: row.displayName,
      hasAccount: row.hasAccount,
      hasNewsletter: row.hasNewsletter,
      optedIn: !row.accountOptedOut && !row.newsletterOptedOut,
      accountActive: !row.accountInactive,
      unsubscribedAt: row.unsubscribedAt,
    }))
    .sort((a, b) => a.email.localeCompare(b.email, "en", { sensitivity: "base" }));
}
