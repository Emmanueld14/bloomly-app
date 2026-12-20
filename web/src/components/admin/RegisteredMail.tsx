"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  mergeRegisteredMail,
  type AccountMail,
  type NewsletterMail,
  type RegisteredMail,
} from "@/lib/registered-mail";
import { studioWhen } from "@/lib/studio";

const ACCOUNT_COLUMNS = "email, display_name, email_notifications, is_active";
const NEWSLETTER_COLUMNS = "email, name, unsubscribed_at";

function Leaf() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M5 19c7.2-.8 13-6.6 14-14C12.2 5.2 6.4 10.6 5 19z" />
      <path d="M9 16.2c2-2.2 4.2-4 7.2-5.4" fill="none" stroke="#FAF9F6" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

function sourceLabel(row: RegisteredMail) {
  if (row.hasAccount && row.hasNewsletter) return "Account and newsletter";
  if (row.hasAccount) return "Account";
  return "Newsletter";
}

export function RegisteredMail() {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [rows, setRows] = useState<RegisteredMail[]>([]);
  const [query, setQuery] = useState("");
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ email: string; optedIn: boolean } | null>(null);

  const load = useCallback(async () => {
    const [accounts, newsletters] = await Promise.all([
      supabase.from("profiles").select(ACCOUNT_COLUMNS),
      supabase.from("subscribers").select(NEWSLETTER_COLUMNS),
    ]);
    if (accounts.error) throw new Error(accounts.error.message);
    if (newsletters.error) throw new Error(newsletters.error.message);
    setRows(
      mergeRegisteredMail(
        (accounts.data || []) as AccountMail[],
        (newsletters.data || []) as NewsletterMail[]
      )
    );
  }, [supabase]);

  useEffect(() => {
    let cancelled = false;
    async function start() {
      try {
        await load();
        if (!cancelled) setError("");
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load registered mail.");
        }
      } finally {
        if (!cancelled) setReady(true);
      }
    }
    void start();
    return () => {
      cancelled = true;
    };
  }, [load]);

  async function signOut() {
    await supabase.auth.signOut();
    router.replace("/login/");
  }

  async function applyPreference(email: string, optedIn: boolean) {
    setPending(email);
    setError("");
    setNotice("");
    const { error: updateError } = await supabase.rpc("admin_set_registered_mail_preference", {
      target_email: email,
      opted_in: optedIn,
    });
    if (updateError) {
      setPending(null);
      setConfirm(null);
      setError(updateError.message);
      return;
    }
    try {
      await load();
      setNotice(optedIn ? `${email} is opted in.` : `${email} is unsubscribed.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The preference was saved, but the list could not refresh.");
    } finally {
      setPending(null);
      setConfirm(null);
    }
  }

  const needle = query.trim().toLowerCase();
  const visible = needle
    ? rows.filter((row) => {
        const name = row.displayName?.toLowerCase() || "";
        return row.email.toLowerCase().includes(needle) || name.includes(needle);
      })
    : rows;
  const optedInCount = rows.filter((row) => row.optedIn).length;

  return (
    <div className="studio-app">
      <div className="studio studio-mail">
        <header className="studio-top">
          <Link className="studio-brand" href="/admin/">
            <Leaf />
            Bloomly Studio
          </Link>
          <div className="studio-top-actions">
            <Link className="studio-text-link" href="/admin/">
              Studio
            </Link>
            <a className="studio-text-link" href="https://bloomly.co.ke/" target="_blank" rel="noopener noreferrer">
              View live site
            </a>
            <button type="button" className="studio-text-link" onClick={() => void signOut()}>
              Sign out
            </button>
          </div>
        </header>

        <h1 className="studio-mail-title">Registered mail</h1>
        <p className="studio-mail-lead">
          Addresses on Bloomly accounts and the newsletter. Unsubscribe or restore the preference. This page does not send email.
        </p>

        <section className="studio-stats" aria-label="Registered mail summary">
          <article className="studio-stat">
            <span>Addresses</span>
            <strong>{ready ? rows.length : "–"}</strong>
          </article>
          <article className="studio-stat">
            <span>Opted in</span>
            <strong>{ready ? optedInCount : "–"}</strong>
          </article>
          <article className="studio-stat">
            <span>Unsubscribed</span>
            <strong>{ready ? rows.length - optedInCount : "–"}</strong>
          </article>
        </section>

        {notice ? (
          <p className="studio-note" role="status">
            {notice}
          </p>
        ) : null}
        {error ? <p className="studio-banner">{error}</p> : null}

        <label className="studio-sr" htmlFor="mail-search">
          Search registered addresses
        </label>
        <input
          id="mail-search"
          className="studio-mail-search"
          type="search"
          value={query}
          placeholder="Search addresses"
          onChange={(event) => setQuery(event.target.value)}
        />

        {!ready ? <p className="studio-empty">Loading registered addresses…</p> : null}
        {ready && rows.length === 0 && !error ? (
          <p className="studio-empty">No registered addresses yet.</p>
        ) : null}
        {ready && rows.length > 0 && visible.length === 0 ? (
          <p className="studio-empty">No addresses match that search.</p>
        ) : null}

        {ready && visible.length > 0 ? (
          <div className="studio-list">
            {visible.map((row) => (
              <article key={row.email.toLowerCase()} className="studio-item">
                <div className="studio-badges">
                  <span className={row.optedIn ? "studio-badge studio-badge-published" : "studio-badge studio-badge-pending"}>
                    {row.optedIn ? "Opted in" : "Unsubscribed"}
                  </span>
                  <span className="studio-badge">{sourceLabel(row)}</span>
                  {row.hasAccount && !row.accountActive ? (
                    <span className="studio-badge">Account inactive</span>
                  ) : null}
                </div>
                <h2>{row.email}</h2>
                <p>
                  {row.displayName ? row.displayName : "No name on file"}
                  {row.unsubscribedAt ? ` · Unsubscribed ${studioWhen(row.unsubscribedAt)}` : ""}
                </p>
                <div className="studio-item-foot">
                  <button
                    type="button"
                    className={row.optedIn ? "studio-btn studio-btn-stone" : "studio-btn studio-btn-primary"}
                    disabled={pending !== null}
                    onClick={() => setConfirm({ email: row.email, optedIn: !row.optedIn })}
                  >
                    {pending === row.email ? "Saving…" : row.optedIn ? "Unsubscribe" : "Restore"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : null}

        {confirm ? (
          <div className="studio-modal" role="dialog" aria-modal="true" aria-labelledby="mail-dialog-title">
            <div className="studio-modal-card">
              <h2 id="mail-dialog-title">{confirm.optedIn ? "Restore this address?" : "Unsubscribe this address?"}</h2>
              <p>
                <strong>{confirm.email}</strong>
                {confirm.optedIn
                  ? " will be opted in to new story email again. Nothing is sent from this page."
                  : " will not receive new story email. Nothing is sent from this page."}
              </p>
              <div className="studio-modal-actions">
                <button type="button" className="studio-btn studio-btn-stone" onClick={() => setConfirm(null)} disabled={pending !== null}>
                  Keep
                </button>
                <button
                  type="button"
                  className={confirm.optedIn ? "studio-btn studio-btn-primary" : "studio-btn studio-btn-danger-solid"}
                  disabled={pending !== null}
                  onClick={() => void applyPreference(confirm.email, confirm.optedIn)}
                >
                  {pending ? "Saving…" : confirm.optedIn ? "Restore" : "Unsubscribe"}
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
