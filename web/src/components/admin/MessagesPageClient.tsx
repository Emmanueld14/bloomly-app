"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AdminErrorState, AdminLoadingState } from "@/components/ui/States";
import { createClient } from "@/lib/supabase/client";
import type { CommunityMessage } from "@/lib/types";
import { formatDateTime } from "@/lib/utils";

const KINDS = ["all", "feedback", "writer", "volunteer", "programme"] as const;

export function MessagesPageClient() {
  const [rows, setRows] = useState<CommunityMessage[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [kind, setKind] = useState<(typeof KINDS)[number]>("all");
  const [pendingId, setPendingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const supabase = createClient();
    const { data, error: fetchError } = await supabase
      .from("community_messages")
      .select("id, kind, name, email, subject, message, status, created_at")
      .order("created_at", { ascending: false })
      .limit(300);
    if (fetchError) {
      setError(fetchError.message);
      setRows([]);
      return;
    }
    setRows((data || []) as CommunityMessage[]);
    setError(null);
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(id);
  }, [load]);

  const visible = useMemo(
    () => (rows || []).filter((row) => kind === "all" || row.kind === kind),
    [rows, kind]
  );

  async function setStatus(row: CommunityMessage, status: "reviewed" | "closed" | "new") {
    if (status === "closed" && !confirm("Close this message? You can reopen it later.")) return;
    setPendingId(row.id);
    setError(null);
    const supabase = createClient();
    const { error: updateError } = await supabase.from("community_messages").update({ status }).eq("id", row.id);
    setPendingId(null);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    await load();
  }

  if (!rows && !error) return <AdminLoadingState />;
  if (error && !rows) return <AdminErrorState message={error} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Messages</h1>
          <p className="mt-1 text-sm text-gray-500">Feedback, writer interest, volunteering, and programme registrations.</p>
        </div>
        <label className="text-sm text-gray-600">
          Show
          <select className="admin-input ml-2" value={kind} onChange={(event) => setKind(event.target.value as (typeof KINDS)[number])}>
            {KINDS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error ? <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
      <div className="space-y-3">
        {visible.length === 0 ? (
          <p className="rounded-lg border border-[var(--admin-border)] bg-white px-4 py-10 text-center text-sm text-gray-500">
            Nothing in this list.
          </p>
        ) : (
          visible.map((row) => {
            const busy = pendingId === row.id;
            return (
              <article key={row.id} className="rounded-lg border border-[var(--admin-border)] bg-white p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-base font-semibold capitalize text-gray-900">
                    {row.kind}
                    {row.subject ? ` · ${row.subject}` : ""}
                  </h2>
                  <span className="text-xs uppercase tracking-wide text-gray-500">{row.status}</span>
                </div>
                <p className="mt-1 text-xs text-gray-500">
                  {row.name || "No name"} · {row.email} · {formatDateTime(row.created_at)}
                </p>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-gray-700">{row.message}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" className="admin-btn admin-btn-secondary !px-3 !py-1.5 text-xs" disabled={busy} onClick={() => void setStatus(row, "new")}>
                    Mark new
                  </button>
                  <button type="button" className="admin-btn admin-btn-primary !px-3 !py-1.5 text-xs" disabled={busy} onClick={() => void setStatus(row, "reviewed")}>
                    Reviewed
                  </button>
                  <button type="button" className="admin-btn admin-btn-danger !px-3 !py-1.5 text-xs" disabled={busy} onClick={() => void setStatus(row, "closed")}>
                    Close
                  </button>
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
